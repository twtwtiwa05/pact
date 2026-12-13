/**
 * AI가 하는 여섯 가지 일. 모두 서버에서 실제 모델을 부르고, 정해진 형식으로 받아 검사한 뒤 돌려준다.
 *
 *  1. analyzeBrief      과제 분석      안내문(글 또는 PDF) → 산출물과 작업 목록
 *  2. nextTalkTurn      이야기 진행    지금까지의 대화 → 다음 질문 하나 또는 마무리 요약
 *  3. draftAgreement    합의안 생성    작업 목록 + 전원의 요약 → 배정·룰·조항
 *  4. reviseAgreement   수정 반영      초안 + 수정 요청 → 수정 합의안과 바뀐 점
 *  5. replyToVent       털어놓기       원문 + 합의안 + 완료 기록 → 공감·사실 정리·번역된 요청 문장
 *  6. recheckAgreement  재점검         기존 합의안 + 완료 기록 + 새 요약 → 수정 합의안과 바뀐 점
 */
import { MAX_WORK_ITEMS, MIN_WORK_ITEMS } from "@/lib/config";
import type { Assignment, Member, Room, TalkKind, Turn } from "@/lib/types";
import type { AnalysisResult } from "@/lib/view-types";
import { AppError } from "../errors";
import type { DraftContent } from "../room/mutations";
import { currentDraft, findMember, pendingRevisions, roomToday, roundTalks } from "../room/stage";
import { EMPTY_SUMMARY_VALUE, maxTurnsFor, minTurnsFor } from "../room/talk-rules";
import { generateStructured } from "./client";
import type { UserContent } from "./client";
import {
  agreementBlock,
  assignmentBlock,
  datesBlock,
  membersBlock,
  recordsBlock,
  standingAgreement,
  summariesBlock,
  transcriptBlock,
  workItemsBlock,
  workOrderBlock,
} from "./context";
import { checkAgreement, checkTranslated } from "./guard";
import type { AgreementCheckContext, PrivateText } from "./guard";
import {
  AGREEMENT_SYSTEM,
  ANALYZE_SYSTEM,
  INTRO_SYSTEM,
  RECHECK_AGREEMENT_SYSTEM,
  RECHECK_SYSTEM,
  REVISION_SYSTEM,
  VENT_SYSTEM,
} from "./prompts";
import {
  AgreementSchema,
  AnalysisSchema,
  IntroTurnSchema,
  RecheckTurnSchema,
  RevisedAgreementSchema,
  VentSchema,
} from "./schemas";
import type { AgreementOutput, AnalysisOutput, TurnOutput, VentOutput } from "./schemas";

const MAX_DELIVERABLES = 6;
const MAX_QUESTION_LENGTH = 500;

// ── 1. 과제 분석 ──────────────────────────────────────────────

export interface BriefInput {
  name: string;
  deadline: string;
  today: string;
  text: string | null;
  /** PDF 파일의 base64 (줄바꿈 없음) */
  pdfBase64: string | null;
}

function normalizeAnalysis(output: AnalysisOutput): AnalysisResult {
  const workItems = output.workItems.slice(0, MAX_WORK_ITEMS).map((item, index) => ({
    title: item.title.trim().slice(0, 40),
    detail: item.detail.trim().slice(0, 200),
    effort: item.effort,
    // 앞에 있는 작업만 가리킬 수 있다
    dependsOn: [...new Set(item.dependsOn)].filter((target) => Number.isInteger(target) && target >= 0 && target < index),
  }));
  const deliverables = output.deliverables
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, MAX_DELIVERABLES);
  return { deliverables, workItems };
}

export async function analyzeBrief(input: BriefInput): Promise<AnalysisResult> {
  const header = `<과제_이름>${input.name}</과제_이름>\n<오늘>${input.today}</오늘>\n<최종_마감>${input.deadline}</최종_마감>`;
  const ask = "이 과제 안내문을 읽고 산출물과 작업 목록을 정리해 주세요.";
  const user: UserContent = input.pdfBase64
    ? [
        { type: "document", source: { type: "base64", media_type: "application/pdf", data: input.pdfBase64 } },
        { type: "text", text: `${header}\n\n위 PDF가 과제 안내문이에요. ${ask}` },
      ]
    : `${header}\n\n<과제_안내문>\n${input.text ?? ""}\n</과제_안내문>\n\n${ask}`;

  const output = await generateStructured({
    label: "analyze",
    tier: "quality",
    effort: "low",
    system: ANALYZE_SYSTEM,
    user,
    schema: AnalysisSchema,
    check: (value, isFinalAttempt) => {
      const count = value.workItems.length;
      if (count < 2) return "작업이 너무 적어요. 산출물을 만드는 데 필요한 기본 단계로 나눠 주세요.";
      if (!isFinalAttempt && (count < MIN_WORK_ITEMS || count > MAX_WORK_ITEMS)) {
        return `작업은 ${MIN_WORK_ITEMS}~${MAX_WORK_ITEMS}개여야 해요. 지금은 ${count}개예요.`;
      }
      return value.workItems.some((item) => !item.title.trim()) ? "제목이 빈 작업이 있어요." : null;
    },
  });
  return normalizeAnalysis(output);
}

// ── 2. 이야기 진행 ─────────────────────────────────────────────

function progressNote(kind: TalkKind, answered: number): string {
  const min = minTurnsFor(kind);
  const max = maxTurnsFor(kind);
  if (answered === 0) return "아직 대화를 시작하지 않았어요. 첫 질문을 해 주세요 (action=ask).";
  if (answered >= max) {
    return `상대가 ${answered}번 답했어요. 더 묻지 말고 이번에 반드시 마무리해 주세요 (action=wrap_up). 아직 못 들은 주제는 "따로 말하지 않았어요"로 정리해요.`;
  }
  if (answered < min) {
    return `상대가 ${answered}번 답했어요. 아직 마무리하지 말고 다음 질문을 해 주세요 (action=ask). 남은 질문 기회는 ${max - answered}번이에요.`;
  }
  return `상대가 ${answered}번 답했어요. 알아내야 할 주제를 모두 들었으면 마무리하고 (action=wrap_up), 빠진 주제가 있으면 하나만 더 물어 주세요 (action=ask). 남은 질문 기회는 ${max - answered}번이에요.`;
}

function checkTurn(value: TurnOutput, kind: TalkKind, answered: number, isFinalAttempt: boolean): string | null {
  if (!value.message.trim()) return "message가 비어 있어요.";
  if (answered === 0 && value.action !== "ask") return "아직 대화를 시작하지 않았어요. 첫 질문을 해 주세요 (action=ask, summary=null).";
  if (answered >= maxTurnsFor(kind) && value.action !== "wrap_up") {
    return "더 물을 수 없어요. action을 wrap_up으로 하고 summary를 채워 주세요.";
  }
  if (value.action === "wrap_up" && !value.summary) return "wrap_up일 때는 summary의 모든 칸을 채워야 해요.";
  if (value.action === "ask" && value.message.length > MAX_QUESTION_LENGTH) return "질문이 너무 길어요. 두세 문장으로 줄여 주세요.";
  if (!isFinalAttempt && value.action === "wrap_up" && answered < minTurnsFor(kind)) {
    return "아직 마무리하기에 일러요. 못 들은 주제를 하나 물어 주세요 (action=ask).";
  }
  return null;
}

/** 다음 질문 하나, 또는 마무리 요약. turns 에는 방금 받은 답까지 들어 있어야 한다 */
export async function nextTalkTurn(room: Room, member: Member, turns: Turn[], kind: TalkKind): Promise<TurnOutput> {
  const answered = turns.filter((turn) => turn.role === "me").length;
  const blocks = [
    assignmentBlock(room),
    datesBlock(room),
    workItemsBlock(room),
    `<대화_상대>${member.name}</대화_상대>`,
    kind === "recheck" ? recordsBlock(room, member.id).replace(/완료_기록/g, "내_작업") : null,
    transcriptBlock(turns, member.name),
    `<진행_상황>${progressNote(kind, answered)}</진행_상황>`,
  ].filter(Boolean);

  const common = {
    label: `talk.${kind}`,
    tier: "fast" as const,
    user: blocks.join("\n\n"),
    check: (value: TurnOutput, isFinalAttempt: boolean) => checkTurn(value, kind, answered, isFinalAttempt),
  };
  return kind === "intro"
    ? generateStructured({ ...common, system: INTRO_SYSTEM, schema: IntroTurnSchema })
    : generateStructured({ ...common, system: RECHECK_SYSTEM, schema: RecheckTurnSchema });
}

// ── 3·4·6. 합의안 ──────────────────────────────────────────────

/** 각자가 비공개로 한 말: 이번 라운드의 요약과 아직 반영되지 않은 수정 요청 */
function privateTextsOf(room: Room): PrivateText[] {
  const nameOf = (memberId: string): string => findMember(room, memberId)?.name ?? "";
  const summaries = roundTalks(room).flatMap((talk) =>
    (talk.summary ?? [])
      .filter((field) => field.value !== EMPTY_SUMMARY_VALUE)
      .map((field) => ({ owner: nameOf(talk.memberId), text: field.value })),
  );
  const notes = pendingRevisions(room).map((approval) => ({ owner: nameOf(approval.memberId), text: approval.note }));
  return [...summaries, ...notes];
}

function checkContextOf(room: Room, needsChanges: boolean): AgreementCheckContext {
  const nameOf = (memberId: string): string => findMember(room, memberId)?.name ?? "";
  const done = room.tasks.filter((task) => task.doneAt !== null);
  return {
    memberNames: room.members.map((member) => member.name),
    workItems: room.workItems,
    today: roomToday(room),
    deadline: room.deadline,
    locked: new Map(done.map((task) => [task.id, { ownerName: nameOf(task.ownerId), due: task.due }])),
    needsChanges,
    privateTexts: privateTextsOf(room),
  };
}

/** AI 출력을 저장할 모양으로 바꾼다. 이미 끝난 작업은 AI가 무엇을 냈든 기존 기록 그대로 둔다 */
function toDraftContent(room: Room, output: AgreementOutput): DraftContent {
  const idByName = new Map(room.members.map((member) => [member.name, member.id]));
  const doneTasks = new Map(room.tasks.filter((task) => task.doneAt !== null).map((task) => [task.id, task]));
  const byItem = new Map(output.assignments.map((assignment) => [assignment.workItemId, assignment]));

  const assignments: Assignment[] = room.workItems.map((item) => {
    const done = doneTasks.get(item.id);
    if (done) return { workItemId: item.id, title: item.title, ownerId: done.ownerId, due: done.due, reason: done.reason };
    const assigned = byItem.get(item.id);
    const ownerId = assigned ? idByName.get(assigned.ownerName) : undefined;
    if (!assigned || !ownerId) throw new AppError("ai_invalid", "AI가 내용을 정리하지 못했어요. 다시 시도해 주세요.", 502);
    return { workItemId: item.id, title: item.title, ownerId, due: assigned.due, reason: assigned.reason.trim() };
  });

  return {
    preamble: output.preamble.trim(),
    assignments,
    rules: output.rules.map((rule) => rule.trim()),
    fallbacks: output.fallbacks.map((clause) => clause.trim()),
    changes: (output.changes ?? []).map((change) => change.trim()).filter(Boolean),
  };
}

export async function draftAgreement(room: Room): Promise<DraftContent> {
  const context = checkContextOf(room, false);
  const user = [
    assignmentBlock(room),
    datesBlock(room),
    membersBlock(room),
    workItemsBlock(room),
    summariesBlock(room),
    "위 내용을 바탕으로 합의안을 써 주세요.",
  ].join("\n\n");

  const output = await generateStructured({
    label: "agreement",
    tier: "quality",
    system: AGREEMENT_SYSTEM,
    user,
    schema: AgreementSchema,
    check: (value, isFinalAttempt) => checkAgreement(value, context, isFinalAttempt),
  });
  return toDraftContent(room, output);
}

export async function reviseAgreement(
  room: Room,
  requests: { name: string; note: string }[],
): Promise<DraftContent> {
  const draft = currentDraft(room);
  if (!draft) throw new AppError("wrong_step", "지금은 수정할 초안이 없어요.", 409);
  const context = checkContextOf(room, true);
  const requestLines = requests.map((request) => `[${request.name}의 요청] ${request.note}`).join("\n");
  const user = [
    assignmentBlock(room),
    datesBlock(room),
    membersBlock(room),
    workItemsBlock(room),
    summariesBlock(room),
    recordsBlock(room),
    agreementBlock(room, draft, "검토_중인_초안"),
    `<수정_요청 비공개="true">\n${requestLines}\n</수정_요청>`,
    "수정 요청을 반영한 수정 합의안 전체와 바뀐 점(changes)을 써 주세요. 누가 요청했는지는 드러내지 않아요.",
  ].join("\n\n");

  const output = await generateStructured({
    label: "revision",
    tier: "quality",
    system: REVISION_SYSTEM,
    user,
    schema: RevisedAgreementSchema,
    check: (value, isFinalAttempt) => checkAgreement(value, context, isFinalAttempt),
  });
  return toDraftContent(room, output);
}

export async function recheckAgreement(room: Room): Promise<DraftContent> {
  const standing = standingAgreement(room);
  if (!standing) throw new AppError("wrong_step", "확정된 합의안이 없어요.", 409);
  const context = checkContextOf(room, true);
  const user = [
    assignmentBlock(room),
    datesBlock(room),
    membersBlock(room),
    workItemsBlock(room),
    agreementBlock(room, standing, "기존_합의안"),
    recordsBlock(room),
    summariesBlock(room),
    "완료 기록과 각자의 새 사정을 반영한 수정 합의안 전체와 바뀐 점(changes)을 써 주세요.",
  ].join("\n\n");

  const output = await generateStructured({
    label: "recheck",
    tier: "quality",
    system: RECHECK_AGREEMENT_SYSTEM,
    user,
    schema: RevisedAgreementSchema,
    check: (value, isFinalAttempt) => checkAgreement(value, context, isFinalAttempt),
  });
  return toDraftContent(room, output);
}

// ── 5. 털어놓기 ───────────────────────────────────────────────

const squash = (text: string): string => text.replace(/\s+/g, " ").trim();

/** AI가 고른 조항이 실제 합의안에 있는 문장인지 확인한다. 없으면 제안 자체를 지운다 */
function matchClause(room: Room, output: VentOutput): Pick<VentOutput, "ruleClause" | "ruleMessage"> {
  const standing = standingAgreement(room);
  if (!standing || !output.ruleClause || !output.ruleMessage) return { ruleClause: null, ruleMessage: null };
  const wanted = squash(output.ruleClause);
  const clause = [...standing.rules, ...standing.fallbacks].find((candidate) => {
    const normalized = squash(candidate);
    return normalized === wanted || normalized.includes(wanted) || wanted.includes(normalized);
  });
  return clause ? { ruleClause: clause, ruleMessage: output.ruleMessage.trim() } : { ruleClause: null, ruleMessage: null };
}

/** 프롬프트의 줄 앞에 붙는 내부 번호(w1, 작업 id). 사람이 읽는 글에 나오면 안 된다 */
function internalIds(room: Room): string[] {
  return [...room.workItems.map((item) => item.id), ...room.tasks.map((task) => task.id)].filter((id) => id.length >= 2);
}

function idPattern(id: string, flags: string): RegExp {
  const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`['"‘’“”]?(?<![A-Za-z0-9_])${escaped}(?![A-Za-z0-9_])['"‘’“”]?\\s*`, flags);
}

function findInternalId(text: string, ids: string[]): string | null {
  return ids.find((id) => idPattern(id, "").test(text)) ?? null;
}

/** 사람이 읽는 글로 다듬는다: 내부 번호를 빼고, 2026-12-17 같은 날짜를 "12월 17일"로 바꾼다 */
function stripInternalIds(text: string, ids: string[]): string {
  return ids
    .reduce((result, id) => result.replace(idPattern(id, "g"), ""), text)
    .replace(/\d{4}-(\d{2})-(\d{2})/g, (_iso, month: string, day: string) => `${Number(month)}월 ${Number(day)}일`)
    // 날짜를 바꾸면서 어긋난 조사를 맞춘다: "17일예요" → "17일이에요"
    .replace(/일예요/g, "일이에요")
    .replace(/일였/g, "일이었")
    .trim();
}

export async function replyToVent(room: Room, member: Member, raw: string): Promise<VentOutput> {
  const standing = standingAgreement(room);
  const names = room.members.map((candidate) => candidate.name);
  const ids = internalIds(room);
  const user = [
    assignmentBlock(room),
    datesBlock(room),
    `<글쓴이>${member.name}</글쓴이>`,
    // 어떤 작업이 어떤 작업을 기다리는지 지어내지 않도록, 선후 관계를 작업 이름으로 적은 목록도 함께 준다
    workOrderBlock(room),
    standing ? agreementBlock(room, standing, "합의안") : "<합의안>아직 확정된 합의안이 없음</합의안>",
    recordsBlock(room),
    `<털어놓은_글 비공개="true">\n${raw}\n</털어놓은_글>`,
  ].join("\n\n");

  const output = await generateStructured({
    label: "vent",
    tier: "fast",
    system: VENT_SYSTEM,
    user,
    schema: VentSchema,
    check: (value, isFinalAttempt) => {
      if (!value.empathy.trim()) return "- empathy가 비어 있어요.";
      if (value.facts.length === 0) return "- facts를 1개 이상 써 주세요.";
      const written = [value.empathy, ...value.facts, value.translated, value.ruleMessage ?? ""].join("\n");
      const leaked = isFinalAttempt ? null : findInternalId(written, ids);
      if (leaked) return `- '${leaked}' 같은 내부 번호는 쓰지 말고 작업 이름으로만 써 주세요.`;
      const translated = checkTranslated(value.translated, names, isFinalAttempt);
      if (translated) return `translated를 고쳐 주세요.\n${translated}`;
      const message = value.ruleMessage ? checkTranslated(value.ruleMessage, names, isFinalAttempt) : null;
      return message ? `ruleMessage를 고쳐 주세요.\n${message}` : null;
    },
  });

  return {
    empathy: stripInternalIds(output.empathy, ids),
    facts: output.facts.map((fact) => stripInternalIds(fact, ids)).filter(Boolean).slice(0, 5),
    translated: stripInternalIds(output.translated, ids),
    ...matchClause(room, output),
  };
}

