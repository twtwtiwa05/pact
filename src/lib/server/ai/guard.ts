/**
 * AI가 낸 합의안을 저장하기 전에 서버가 직접 검사한다.
 *
 * - 형식: 모든 작업이 한 번씩 배정됐는지, 담당자와 날짜가 유효한지
 * - 비공개 원칙: 배정 이유에 다른 팀원 이름이 나오지 않는지, 룰과 조항에 사람 이름이 없는지,
 *   비난하는 단어가 없는지, 누군가 비공개로 한 말을 그대로 베끼지 않았는지
 * - 공정함: 작업량이 한 사람에게 몰리지 않는지
 *
 * 문제가 있으면 모델에게 돌려줄 설명을 문자열로 준다. 없으면 null.
 *
 * 이 검사가 잡지 못하는 것도 있다: 이름 없이 "야간에 일하는 사람" 처럼 돌려 말한 표현,
 * 뜻만 옮긴 바꿔 쓰기. 그런 것은 지시문(prompts.ts)의 비공개 원칙에 맡긴다.
 */
import { addDays, diffDays, isValidYmd } from "@/lib/format";
import type { Effort, WorkItem } from "@/lib/types";
import type { AgreementOutput } from "./schemas";

const EFFORT_WEIGHT: Record<Effort, number> = { S: 1, M: 2, L: 3 };
const BLAME_WORDS = ["무책임", "무임승차", "잠수", "게으", "민폐", "불성실", "뺀질", "프리라이더"];
const MAX_LOAD_GAP = 3;
/** 마감이 이미 지난 방에서 재점검할 때 허용하는 여유(일) */
const OVERDUE_GRACE_DAYS = 7;
/** 이름이 이 글자 수보다 짧으면 흔한 낱말과 겹치기 쉬워, 사람을 가리키는 꼴일 때만 잡는다 */
const MIN_PLAIN_NAME_LENGTH = 2;
/** 비공개로 한 말과 이만큼 이상 글자가 그대로 이어지면 베낀 것으로 본다 (띄어쓰기·문장부호 제외) */
const COPY_RUN_SOFT = 16;
const COPY_RUN_HARD = 28;

/** 사람을 가리킬 때 이름 뒤에 붙는 말. "수정을 요청" 같은 일반 낱말과 구분하는 데 쓴다 */
const PERSON_SUFFIX = "(?:\\s?님|\\s?씨|이가|이\\s|가\\s|에게|한테|이랑|랑\\s|의\\s|이는\\s|는\\s|은\\s)";

export interface PrivateText {
  /** 그 말을 한 팀원 이름 */
  owner: string;
  text: string;
}

export interface AgreementCheckContext {
  memberNames: string[];
  workItems: WorkItem[];
  today: string;
  deadline: string;
  /** 이미 끝난 작업의 실제 기록. AI가 무엇을 냈든 이 값으로 본다 */
  locked: Map<string, { ownerName: string; due: string }>;
  /** 수정안·재점검안이면 changes 가 있어야 한다 */
  needsChanges: boolean;
  /** 각자가 비공개로 한 말(요약, 수정 요청). 그대로 베꼈는지 검사하는 데만 쓴다 */
  privateTexts: PrivateText[];
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * 글에 나온 팀원 이름을 찾는다.
 * strict 가 아니면 이름이 들어 있기만 해도 잡고(다시 쓰게 하는 용도),
 * strict 면 "민지가", "도윤 님" 처럼 사람을 가리키는 꼴일 때만 잡는다 —
 * 이름이 "수정", "하나" 같은 흔한 낱말과 같을 때 멀쩡한 글을 끝까지 막지 않기 위해서다.
 */
export function findNames(text: string, names: string[], strict: boolean): string[] {
  return names.filter((name) => {
    if (!name) return false;
    const asPerson = new RegExp(`${escapeRegExp(name)}${PERSON_SUFFIX}`).test(text);
    if (strict || name.length < MIN_PLAIN_NAME_LENGTH) return asPerson;
    return text.includes(name);
  });
}

const squeeze = (text: string): string => text.replace(/[\s.,!?'"“”‘’·…()~\-]/g, "");

/** 두 글에서 그대로 이어지는 가장 긴 구간의 글자 수 */
export function longestCommonRun(a: string, b: string): number {
  const left = squeeze(a);
  const right = squeeze(b);
  if (!left || !right) return 0;
  let best = 0;
  let previous = new Array<number>(right.length + 1).fill(0);
  for (let i = 1; i <= left.length; i += 1) {
    const current = new Array<number>(right.length + 1).fill(0);
    for (let j = 1; j <= right.length; j += 1) {
      if (left[i - 1] === right[j - 1]) {
        current[j] = previous[j - 1] + 1;
        if (current[j] > best) best = current[j];
      }
    }
    previous = current;
  }
  return best;
}

/** 끝난 작업은 AI 출력이 아니라 실제 기록으로 바꿔 놓고 검사한다 */
function withLockedRecords(output: AgreementOutput, context: AgreementCheckContext): AgreementOutput {
  if (context.locked.size === 0) return output;
  return {
    ...output,
    assignments: output.assignments.map((assignment) => {
      const record = context.locked.get(assignment.workItemId);
      return record ? { ...assignment, ownerName: record.ownerName, due: record.due } : assignment;
    }),
  };
}

function checkStructure(output: AgreementOutput, context: AgreementCheckContext): string[] {
  const problems: string[] = [];
  const known = new Set(context.workItems.map((item) => item.id));
  const seen = new Map<string, number>();
  for (const assignment of output.assignments) {
    seen.set(assignment.workItemId, (seen.get(assignment.workItemId) ?? 0) + 1);
    if (!known.has(assignment.workItemId)) problems.push(`작업 목록에 없는 workItemId "${assignment.workItemId}"가 있어요.`);
    if (!context.memberNames.includes(assignment.ownerName)) {
      problems.push(`ownerName "${assignment.ownerName}"은 팀원 목록에 없어요. 팀원 이름 그대로 써 주세요.`);
    }
  }
  for (const item of context.workItems) {
    const count = seen.get(item.id) ?? 0;
    if (count === 0) problems.push(`작업 "${item.title}"(${item.id})에 담당자가 없어요.`);
    if (count > 1) problems.push(`작업 "${item.title}"(${item.id})이 두 번 이상 배정됐어요. 담당자는 한 명이에요.`);
  }
  if (output.rules.length < 3 || output.rules.length > 5) problems.push("팀 룰(rules)은 3~5개여야 해요.");
  if (output.fallbacks.length < 1 || output.fallbacks.length > 3) problems.push("못 지킬 때 조항(fallbacks)은 1~3개여야 해요.");
  if (!output.preamble.trim()) problems.push("머리말(preamble)이 비어 있어요.");
  if (context.needsChanges && (output.changes ?? []).length === 0) problems.push("바뀐 점(changes)을 1개 이상 써 주세요.");
  return problems;
}

function checkDates(output: AgreementOutput, context: AgreementCheckContext): string[] {
  const problems: string[] = [];
  // 마감이 이미 지난 방에서도 남은 일을 다시 나눌 수 있게 한다
  const isPastDeadline = diffDays(context.today, context.deadline) < 0;
  const latest = isPastDeadline ? addDays(context.today, OVERDUE_GRACE_DAYS) : context.deadline;
  const dueById = new Map(output.assignments.map((assignment) => [assignment.workItemId, assignment.due]));

  for (const assignment of output.assignments) {
    if (context.locked.has(assignment.workItemId)) continue;
    if (!isValidYmd(assignment.due)) {
      problems.push(`"${assignment.workItemId}"의 기한 "${assignment.due}"이 YYYY-MM-DD 형식이 아니에요.`);
      continue;
    }
    if (diffDays(context.today, assignment.due) < 0) {
      problems.push(`"${assignment.workItemId}"의 기한 ${assignment.due}이 오늘(${context.today})보다 앞이에요.`);
    }
    if (diffDays(assignment.due, latest) < 0) {
      problems.push(`"${assignment.workItemId}"의 기한 ${assignment.due}이 최종 마감(${latest})을 넘어요.`);
    }
  }
  for (const item of context.workItems) {
    const due = dueById.get(item.id);
    if (!due || !isValidYmd(due) || context.locked.has(item.id)) continue;
    for (const dependency of item.dependsOn) {
      const before = dueById.get(dependency);
      if (before && isValidYmd(before) && diffDays(before, due) < 0) {
        problems.push(`"${item.title}"(${due})은 먼저 끝나야 하는 작업(${dependency}, ${before})보다 기한이 빨라요.`);
      }
    }
  }
  return problems;
}

/** 이름과 비난하는 단어 */
function checkNamesAndTone(output: AgreementOutput, context: AgreementCheckContext, strict: boolean): string[] {
  const problems: string[] = [];
  for (const assignment of output.assignments) {
    const others = context.memberNames.filter((name) => name !== assignment.ownerName);
    const leaked = findNames(assignment.reason, others, strict);
    if (leaked.length > 0) {
      problems.push(
        `"${assignment.workItemId}"의 reason에 담당자가 아닌 팀원 이름(${leaked.join(", ")})이 나와요. 담당자 본인이 말한 시간과 선호만 근거로 써 주세요.`,
      );
    }
  }
  const shared = [output.preamble, ...output.rules, ...output.fallbacks];
  for (const text of shared) {
    const leaked = findNames(text, context.memberNames, strict);
    if (leaked.length > 0) {
      problems.push(`머리말·룰·조항에는 사람 이름을 쓰지 않아요: "${text.slice(0, 40)}…"에 ${leaked.join(", ")}이(가) 있어요.`);
    }
  }
  const everything = [...shared, ...output.assignments.map((assignment) => assignment.reason), ...(output.changes ?? [])];
  for (const word of BLAME_WORDS) {
    if (everything.some((text) => text.includes(word))) {
      problems.push(`비난하거나 평가하는 단어("${word}")가 들어 있어요. 구체적인 행동과 기준으로 바꿔 써 주세요.`);
    }
  }
  return problems;
}

/**
 * 비공개로 한 말을 그대로 옮겨 적었는지 본다.
 * 배정 이유는 담당자 본인의 말을 닮을 수 있으므로 "다른 사람의 말"과만 비교하고,
 * 팀 전체가 읽는 머리말·룰·조항·바뀐 점은 모든 사람의 말과 비교한다.
 */
function checkCopying(output: AgreementOutput, context: AgreementCheckContext, limit: number): string[] {
  const problems: string[] = [];
  const copied = (text: string, sources: PrivateText[]): boolean =>
    sources.some((source) => longestCommonRun(text, source.text) >= limit);

  for (const assignment of output.assignments) {
    const others = context.privateTexts.filter((source) => source.owner !== assignment.ownerName);
    if (copied(assignment.reason, others)) {
      problems.push(`"${assignment.workItemId}"의 reason이 다른 팀원이 비공개로 한 말을 그대로 옮겼어요. 담당자 본인의 시간과 선호만 근거로 새로 써 주세요.`);
    }
  }
  const shared = [output.preamble, ...output.rules, ...output.fallbacks, ...(output.changes ?? [])];
  for (const text of shared) {
    if (copied(text, context.privateTexts)) {
      problems.push(`"${text.slice(0, 30)}…"이 누군가 비공개로 한 말을 그대로 옮겼어요. 뜻만 살려 전원에게 적용되는 문장으로 바꿔 써 주세요.`);
    }
  }
  return problems;
}

/** 팀원별 작업량 (S=1, M=2, L=3) */
export function loadByMember(output: AgreementOutput, context: AgreementCheckContext): Map<string, number> {
  const effortById = new Map(context.workItems.map((item) => [item.id, item.effort]));
  const load = new Map(context.memberNames.map((name) => [name, 0]));
  for (const assignment of output.assignments) {
    const effort = effortById.get(assignment.workItemId);
    if (!effort || !load.has(assignment.ownerName)) continue;
    load.set(assignment.ownerName, (load.get(assignment.ownerName) ?? 0) + EFFORT_WEIGHT[effort]);
  }
  return load;
}

function checkBalance(output: AgreementOutput, context: AgreementCheckContext): string[] {
  const load = loadByMember(output, context);
  const values = [...load.values()];
  const summary = [...load.entries()].map(([name, value]) => `${name} ${value}`).join(", ");

  if (context.workItems.length >= context.memberNames.length && values.some((value) => value === 0)) {
    return [`작업을 하나도 맡지 않은 팀원이 있어요 (작업량: ${summary}). 모든 팀원이 하나 이상 맡게 해 주세요.`];
  }
  if (Math.max(...values) - Math.min(...values) > MAX_LOAD_GAP) {
    return [`작업량이 한쪽으로 몰렸어요 (S=1, M=2, L=3 기준: ${summary}). 차이를 줄여 주세요.`];
  }
  return [];
}

/**
 * 합의안 출력을 검사한다.
 * 첫 시도에서는 조금이라도 의심스러우면 다시 쓰게 하고(이름이 들어 있기만 해도, 16자 이상 겹쳐도, 작업량이 몰려도),
 * 마지막 시도에서는 분명한 위반만 막는다(사람을 가리키는 이름, 28자 이상 베끼기, 형식과 날짜).
 */
export function checkAgreement(
  raw: AgreementOutput,
  context: AgreementCheckContext,
  isFinalAttempt: boolean,
): string | null {
  const output = withLockedRecords(raw, context);
  const problems = [
    ...checkStructure(output, context),
    ...checkDates(output, context),
    ...checkNamesAndTone(output, context, isFinalAttempt),
    ...checkCopying(output, context, isFinalAttempt ? COPY_RUN_HARD : COPY_RUN_SOFT),
    ...(isFinalAttempt ? [] : checkBalance(output, context)),
  ];
  return problems.length > 0 ? problems.map((problem) => `- ${problem}`).join("\n") : null;
}

/** 털어놓기 번역 문장 검사: 사람 이름과 비난하는 단어가 없어야 한다 */
export function checkTranslated(text: string, memberNames: string[], isFinalAttempt: boolean): string | null {
  const problems: string[] = [];
  const leaked = findNames(text, memberNames, isFinalAttempt);
  if (leaked.length > 0) {
    problems.push(`사람 이름(${leaked.join(", ")})이 있어요. 이름 대신 작업 이름으로 말해 주세요.`);
  }
  for (const word of BLAME_WORDS) {
    if (text.includes(word)) problems.push(`비난하는 단어("${word}")가 있어요. 빼 주세요.`);
  }
  if (!text.trim()) problems.push("문장이 비어 있어요.");
  return problems.length > 0 ? problems.map((problem) => `- ${problem}`).join("\n") : null;
}
