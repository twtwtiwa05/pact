/**
 * 방 상태를 바꾸는 함수들. 모두 받은 방을 고치지 않고 새 방을 돌려준다.
 * 조건이 맞지 않으면 AppError 를 던진다. store.updateRoom 안에서 부른다.
 */
import {
  MAX_AI_CALLS_PER_ROOM,
  MAX_REVISIONS_PER_ROUND,
  PIN_LOCK_MAX_MINUTES,
  PIN_LOCK_MINUTES,
  PIN_MAX_FAILURES,
} from "@/lib/config";
import type {
  Agreement,
  Assignment,
  Conversation,
  Decision,
  JobKind,
  Member,
  Room,
  SummaryField,
  Task,
  TeamMessageKind,
  Vent,
  VentChoice,
} from "@/lib/types";
import { hashPin, hashToken, newSalt, newSessionToken, verifyPin } from "../secrets";
import { AppError, badInput, tooMany, wrongStep } from "../errors";
import { newId } from "../ids";
import {
  approvalsFor,
  confirmedAgreement,
  currentDraft,
  deriveStep,
  draftsThisRound,
  findMember,
  isJobRunning,
  myTalk,
  pendingRevisions,
  roomNow,
  roomNowIso,
  talkKindOf,
} from "./stage";
import { EMPTY_SUMMARY_VALUE, SUMMARY_LABELS } from "./talk-rules";

const MAX_SESSIONS_PER_MEMBER = 6;

function replaceMember(room: Room, memberId: string, change: (member: Member) => Member): Room {
  return { ...room, members: room.members.map((member) => (member.id === memberId ? change(member) : member)) };
}

function replaceTalk(room: Room, talkId: string, change: (talk: Conversation) => Conversation): Room {
  return { ...room, conversations: room.conversations.map((talk) => (talk.id === talkId ? change(talk) : talk)) };
}

export function addMessage(room: Room, kind: TeamMessageKind, body: string): Room {
  return { ...room, messages: [...room.messages, { id: newId("msg"), kind, body, at: roomNowIso(room) }] };
}

// ── AI 호출 횟수 ───────────────────────────────────────────────

/**
 * AI를 부르기 전에 횟수를 먼저 센다. 한도를 넘으면 부르지 않는다.
 * 호출 뒤가 아니라 앞에서 세기 때문에, 동시에 여러 요청을 보내도 한도를 넘길 수 없다.
 */
export function reserveAiCall(room: Room): Room {
  if (room.aiCalls >= MAX_AI_CALLS_PER_ROOM) {
    throw tooMany("이 방에서 AI를 부를 수 있는 횟수를 모두 썼어요.");
  }
  return { ...room, aiCalls: room.aiCalls + 1 };
}

// ── 입장 ─────────────────────────────────────────────────────

const lockedError = (minutes: number): AppError =>
  new AppError("locked", `비밀번호를 여러 번 틀렸어요. ${minutes}분 뒤에 다시 시도해 주세요.`, 429);

/** 세션을 하나 더한다. 토큰 원문은 쿠키로만 나간다 */
export function addSession(room: Room, memberId: string): { room: Room; token: string } {
  const token = newSessionToken();
  const next = replaceMember(room, memberId, (member) => ({
    ...member,
    sessionHashes: [...member.sessionHashes, hashToken(token)].slice(-MAX_SESSIONS_PER_MEMBER),
    failedPins: 0,
    lockCount: 0,
    lockedUntil: null,
  }));
  return { room: next, token };
}

/**
 * 처음이면 비밀번호를 정하고, 다시 올 때는 확인한다.
 * 틀렸을 때는 실패 횟수를 저장해야 하므로 오류를 던지지 않고 failure 로 알려 준다.
 */
export function joinMember(
  room: Room,
  memberId: string,
  pin: string,
): { room: Room; token: string | null; failure: AppError | null } {
  const member = findMember(room, memberId);
  if (!member) throw badInput("이 방에 없는 이름이에요. 다시 골라 주세요.");

  if (member.lockedUntil && Date.parse(member.lockedUntil) > Date.now()) {
    const minutesLeft = Math.max(1, Math.ceil((Date.parse(member.lockedUntil) - Date.now()) / 60_000));
    throw lockedError(minutesLeft);
  }

  if (member.pinHash === null || member.pinSalt === null) {
    const salt = newSalt();
    const withPin = replaceMember(room, memberId, (current) => ({
      ...current,
      pinSalt: salt,
      pinHash: hashPin(pin, salt),
    }));
    return { ...addSession(withPin, memberId), failure: null };
  }

  if (verifyPin(pin, member.pinSalt, member.pinHash)) {
    return { ...addSession(room, memberId), failure: null };
  }

  const failures = member.failedPins + 1;
  const isLocked = failures >= PIN_MAX_FAILURES;
  const lockCount = member.lockCount ?? 0;
  const lockMinutes = Math.min(PIN_LOCK_MINUTES * 2 ** lockCount, PIN_LOCK_MAX_MINUTES);
  const next = replaceMember(room, memberId, (current) => ({
    ...current,
    failedPins: isLocked ? 0 : failures,
    lockCount: isLocked ? lockCount + 1 : lockCount,
    lockedUntil: isLocked ? new Date(Date.now() + lockMinutes * 60_000).toISOString() : null,
  }));
  const failure = isLocked
    ? lockedError(lockMinutes)
    : new AppError("wrong_pin", `비밀번호가 맞지 않아요. (${failures}/${PIN_MAX_FAILURES})`, 401);
  return { room: next, token: null, failure };
}

// ── 이야기하기 ─────────────────────────────────────────────────

export function startTalk(room: Room, memberId: string, firstQuestion: string): Room {
  if (myTalk(room, memberId)) return room;
  const talk: Conversation = {
    id: newId("talk"),
    memberId,
    round: room.round,
    kind: talkKindOf(room),
    turns: [{ role: "ai", text: firstQuestion, at: roomNowIso(room) }],
    summary: null,
    done: false,
    doneAt: null,
  };
  return { ...room, conversations: [...room.conversations, talk] };
}

/** 내 답과 AI의 다음 말을 한 번에 붙인다. 그 사이 대화가 바뀌었으면(중복 전송) 막는다 */
export function appendExchange(
  room: Room,
  memberId: string,
  expectedTurns: number,
  answer: string,
  aiMessage: string,
  summary: SummaryField[] | null,
): Room {
  const talk = myTalk(room, memberId);
  if (!talk || talk.done || talk.summary) throw wrongStep("이미 마친 대화예요.");
  if (talk.turns.length !== expectedTurns) throw wrongStep("방금 보낸 답을 처리하고 있어요. 잠시만 기다려 주세요.");
  const at = roomNowIso(room);
  return replaceTalk(room, talk.id, (current) => ({
    ...current,
    turns: [...current.turns, { role: "me", text: answer, at }, { role: "ai", text: aiMessage, at }],
    summary,
  }));
}

/** 본인이 확인(하고 고친) 요약을 받아 제출한다. 칸의 종류와 이름은 서버 것을 쓴다 */
export function submitTalk(room: Room, memberId: string, edited: SummaryField[]): Room {
  const talk = myTalk(room, memberId);
  if (!talk) throw wrongStep("아직 대화를 시작하지 않았어요.");
  if (talk.done) return room;
  if (!talk.summary) throw wrongStep("질문에 조금 더 답한 뒤에 제출할 수 있어요.");

  // 본인이 지운 칸은 지운 대로 둔다. AI가 쓴 원래 문장으로 되돌리지 않는다
  const editedByKey = new Map(edited.map((field) => [field.key, field.value.trim()]));
  const summary = SUMMARY_LABELS[talk.kind].map(({ key, label }) => {
    const original = talk.summary?.find((field) => field.key === key)?.value ?? EMPTY_SUMMARY_VALUE;
    const value = editedByKey.has(key) ? editedByKey.get(key) || EMPTY_SUMMARY_VALUE : original;
    return { key, label, value };
  });
  return replaceTalk(room, talk.id, (current) => ({ ...current, summary, done: true, doneAt: roomNowIso(room) }));
}

// ── 합의안 ───────────────────────────────────────────────────

export interface DraftContent {
  preamble: string;
  assignments: Assignment[];
  rules: string[];
  fallbacks: string[];
  changes: string[];
}

/** 작업을 잡는다. startedAt 이 이 작업의 번호표다 — 끝낼 때 같은 번호표를 든 요청만 결과를 저장한다 */
export function lockJob(room: Room, kind: JobKind, startedAt: string): Room {
  return { ...room, job: { kind, status: "running", startedAt, error: null } };
}

export function failJob(room: Room, kind: JobKind, message: string): Room {
  return { ...room, job: { kind, status: "failed", startedAt: new Date().toISOString(), error: message } };
}

/** 내가 잡은 작업이 아직 그대로인지 (그 사이 다른 요청이 다시 잡았거나 이미 끝났으면 false) */
export function ownsJob(room: Room, startedAt: string): boolean {
  return room.job?.status === "running" && room.job.startedAt === startedAt;
}

/** 새 초안을 올린다. 이전 초안은 물러나고, 동의는 처음부터 다시 받는다 */
export function addDraft(room: Room, content: DraftContent): Room {
  const previous = currentDraft(room);
  const draft: Agreement = {
    id: newId("agr"),
    round: room.round,
    revision: previous ? previous.revision + 1 : 1,
    status: "draft",
    ...content,
    createdAt: roomNowIso(room),
    confirmedAt: null,
  };
  const agreements = room.agreements.map((agreement) =>
    agreement.status === "draft" ? { ...agreement, status: "superseded" as const } : agreement,
  );
  return {
    ...room,
    agreements: [...agreements, draft],
    status: room.round === 1 ? "reviewing" : "rechecking",
    job: null,
  };
}

function buildTasks(room: Room, agreement: Agreement): Task[] {
  const previous = new Map(room.tasks.map((task) => [task.id, task]));
  return agreement.assignments.map((assignment) => ({
    id: assignment.workItemId,
    title: assignment.title,
    ownerId: assignment.ownerId,
    due: assignment.due,
    reason: assignment.reason,
    // 재점검으로 바뀌어도 이미 끝낸 기록은 그대로 둔다
    doneAt: previous.get(assignment.workItemId)?.doneAt ?? null,
  }));
}

function confirmDraft(room: Room, draftId: string): Room {
  const now = roomNowIso(room);
  const agreements = room.agreements.map((agreement) => {
    if (agreement.id === draftId) return { ...agreement, status: "confirmed" as const, confirmedAt: now };
    if (agreement.status === "confirmed") return { ...agreement, status: "superseded" as const };
    return agreement;
  });
  const confirmed = agreements.find((agreement) => agreement.id === draftId);
  if (!confirmed) return room;

  const next: Room = {
    ...room,
    agreements,
    tasks: buildTasks(room, confirmed),
    status: "active",
    job: null,
  };
  const body =
    room.round === 1
      ? "합의안이 확정됐어요. 각자 할 일을 확인해 주세요"
      : "새 합의안이 확정됐어요. 담당과 기한이 바뀌었어요";
  return addMessage(next, "system", body);
}

/** 동의 또는 수정 요청을 기록한다. 전원이 동의하면 그 자리에서 확정한다 */
export function recordDecision(room: Room, memberId: string, decision: Decision, note: string): Room {
  const draft = currentDraft(room);
  if (!draft) throw wrongStep("지금은 검토할 합의안이 없어요.");
  // 수정 반영이 돌아가는 동안에는 받지 않는다. 다만 반영이 실패해 멈춰 있으면,
  // 요청한 사람이 요청을 거두고 동의로 바꿀 수 있어야 방이 막히지 않는다
  const isStuck = deriveStep(room) === "generating" && !isJobRunning(room) && room.job !== null;
  if (deriveStep(room) !== "review" && !(isStuck && decision === "agree")) {
    throw wrongStep("지금 수정 요청을 반영하고 있어요. 새 초안이 나오면 다시 눌러 주세요.");
  }
  if (decision === "revise" && draftsThisRound(room) > MAX_REVISIONS_PER_ROUND) {
    throw wrongStep("수정은 다섯 번까지 할 수 있어요. 남은 부분은 팀에서 직접 정해 주세요.");
  }

  const others = room.approvals.filter(
    (approval) => !(approval.agreementId === draft.id && approval.memberId === memberId),
  );
  const recorded: Room = {
    ...room,
    approvals: [...others, { agreementId: draft.id, memberId, decision, note, at: roomNowIso(room) }],
  };
  // 남은 수정 요청이 없으면 실패 표시를 지워 검토 단계로 돌아간다
  const next: Room = pendingRevisions(recorded).length === 0 ? { ...recorded, job: null } : recorded;

  const agreed = new Set(
    approvalsFor(next, draft.id)
      .filter((approval) => approval.decision === "agree")
      .map((approval) => approval.memberId),
  );
  const isUnanimous = next.members.every((member) => agreed.has(member.id));
  return isUnanimous ? confirmDraft(next, draft.id) : next;
}

/** 데모 전용: 나를 뺀 나머지 팀원을 동의 처리한다 */
export function approveOthers(room: Room, exceptMemberId: string): Room {
  if (deriveStep(room) !== "review") throw wrongStep("합의안을 검토하는 단계에서만 쓸 수 있어요.");
  return room.members
    .filter((member) => member.id !== exceptMemberId)
    .reduce((current, member) => {
      // 중간에 확정됐으면(전원 동의) 더 기록하지 않는다
      return currentDraft(current) ? recordDecision(current, member.id, "agree", "") : current;
    }, room);
}

/** 수정 반영에 쓸 요청 목록 (이름과 내용). AI 호출에만 넘긴다 */
export function revisionRequests(room: Room): { name: string; note: string }[] {
  return pendingRevisions(room).map((approval) => ({
    name: findMember(room, approval.memberId)?.name ?? "",
    note: approval.note,
  }));
}

// ── 작업 보드 ─────────────────────────────────────────────────

export function setTaskDone(room: Room, memberId: string, taskId: string, done: boolean): Room {
  const task = room.tasks.find((candidate) => candidate.id === taskId);
  if (!task) throw badInput("없는 작업이에요.");
  if (task.ownerId !== memberId) throw new AppError("not_owner", "담당자 본인만 완료를 표시할 수 있어요.", 403);
  if ((task.doneAt !== null) === done) return room;
  const doneAt = done ? roomNowIso(room) : null;
  return { ...room, tasks: room.tasks.map((item) => (item.id === taskId ? { ...item, doneAt } : item)) };
}

// ── 재점검 ────────────────────────────────────────────────────

export function openRecheck(room: Room): Room {
  if (room.status !== "active" || !confirmedAgreement(room)) {
    throw wrongStep("합의안이 확정된 뒤에 계획을 다시 짤 수 있어요.");
  }
  const next: Room = { ...room, status: "rechecking", round: room.round + 1, job: null };
  return addMessage(
    next,
    "recheck",
    "계획을 다시 짜기로 했어요. 각자 지금 상황을 AI에게 말해 주세요",
  );
}

// ── 털어놓기 ──────────────────────────────────────────────────

export function addVent(room: Room, vent: Vent): Room {
  return { ...room, vents: [...room.vents, vent] };
}

/** 본인이 고른 대로만 밖으로 나간다. 원문(raw)은 어떤 선택에서도 나가지 않는다 */
export function chooseVent(room: Room, memberId: string, ventId: string, choice: VentChoice): Room {
  const vent = room.vents.find((item) => item.id === ventId && item.memberId === memberId);
  if (!vent) throw badInput("없는 글이에요.");
  if (vent.choice !== null) return room;

  const marked: Room = {
    ...room,
    vents: room.vents.map((item) =>
      item.id === ventId ? { ...item, choice, chosenAt: roomNow(room).toISOString() } : item,
    ),
  };

  if (choice === "keep") return marked;
  if (choice === "send") return addMessage(marked, "request", vent.translated);
  if (choice === "rule") {
    if (!vent.ruleClause || !vent.ruleMessage) throw badInput("지금 상황에 맞는 조항을 찾지 못했어요.");
    return addMessage(marked, "rule", `합의안의 "${vent.ruleClause}" 조항을 적용하자는 제안이에요. ${vent.ruleMessage}`);
  }
  return openRecheck(marked);
}
