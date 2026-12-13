/**
 * 비공개 원칙의 관문.
 *
 * 저장된 방(Room)을 화면에 내보낼 모양(RoomView)으로 바꾸는 곳은 이 파일뿐이다.
 * 모든 API 응답은 여기 두 함수 중 하나를 거친다. 그래서 "다른 팀원의 대화 원문이 어떤 응답에도
 * 나오지 않는다"는 약속은 이 파일만 읽어도 확인할 수 있다.
 *
 *  - 대화(turns, summary): 보는 사람 본인의 것만 꺼낸다
 *  - 털어놓기(raw 포함): 보는 사람 본인의 것만 꺼낸다
 *  - 수정 요청 내용(note): 누구에게도 내보내지 않는다 (AI 호출에만 쓴다)
 *  - 누가 수정을 요청했는지: 본인에게만 보인다. 다른 팀원에게는 "아직 응답 전"과 똑같이 보인다
 *  - 이메일, 비밀번호 해시, 세션: 내보내지 않는다
 */
import { diffDays } from "@/lib/format";
import type { Agreement, Decision, Room, Task, Vent } from "@/lib/types";
import type {
  AgreementView,
  DemoView,
  JobView,
  LobbyView,
  MemberView,
  RoomView,
  TalkView,
  TaskView,
  VentView,
} from "@/lib/view-types";
import { isMailEnabled } from "../mail";
import { maxTurnsFor } from "./talk-rules";
import {
  approvalsFor,
  confirmedAgreement,
  currentDraft,
  deriveStep,
  isJobStale,
  myTalk,
  roomToday,
  talkDoneIds,
} from "./stage";

const STALE_JOB_MESSAGE = "시간이 너무 오래 걸려 멈췄어요. 다시 시도해 주세요.";

export function buildLobbyView(room: Room): LobbyView {
  return {
    joined: false,
    code: room.code,
    name: room.name,
    deadline: room.deadline,
    isDemo: room.demo !== null,
    members: room.members.map((member) => ({
      id: member.id,
      name: member.name,
      joined: member.pinHash !== null,
    })),
  };
}

function nameOf(room: Room, memberId: string): string {
  return room.members.find((member) => member.id === memberId)?.name ?? "알 수 없음";
}

/** 다른 사람의 응답은 "동의"만 보인다. 수정 요청은 본인에게만 보인다 */
function visibleDecision(decision: Decision | undefined, memberId: string, viewerId: string): Decision | null {
  if (!decision) return null;
  return decision === "agree" || memberId === viewerId ? decision : null;
}

function buildMembers(room: Room, viewerId: string): MemberView[] {
  const done = talkDoneIds(room);
  const draft = currentDraft(room);
  const decisions = new Map(
    draft ? approvalsFor(room, draft.id).map((approval) => [approval.memberId, approval.decision]) : [],
  );
  return room.members.map((member) => ({
    id: member.id,
    name: member.name,
    isOwner: member.isOwner,
    isMe: member.id === viewerId,
    joined: member.pinHash !== null || member.sessionHashes.length > 0,
    talkDone: done.has(member.id),
    decision: visibleDecision(decisions.get(member.id), member.id, viewerId),
  }));
}

/** 보는 사람 본인의 이야기만 꺼낸다 */
function buildTalk(room: Room, viewerId: string): TalkView | null {
  const talk = myTalk(room, viewerId);
  if (!talk) return null;
  return {
    kind: talk.kind,
    round: talk.round,
    turns: talk.turns,
    answered: talk.turns.filter((turn) => turn.role === "me").length,
    maxTurns: maxTurnsFor(talk.kind),
    summary: talk.summary,
    done: talk.done,
  };
}

function buildAgreement(room: Room, agreement: Agreement, viewerId: string): AgreementView {
  const approvals = approvalsFor(room, agreement.id);
  const byMember = new Map(approvals.map((approval) => [approval.memberId, approval]));
  const signatures = room.members.map((member) => {
    const approval = byMember.get(member.id);
    const decision = visibleDecision(approval?.decision, member.id, viewerId);
    return {
      memberId: member.id,
      name: member.name,
      decision,
      at: decision ? (approval?.at ?? null) : null,
      // approval.note(수정 요청 내용)는 여기에 넣지 않는다
    };
  });
  return {
    id: agreement.id,
    round: agreement.round,
    revision: agreement.revision,
    status: agreement.status === "confirmed" ? "confirmed" : "draft",
    preamble: agreement.preamble,
    assignments: agreement.assignments.map((assignment) => ({
      workItemId: assignment.workItemId,
      title: assignment.title,
      ownerId: assignment.ownerId,
      ownerName: nameOf(room, assignment.ownerId),
      due: assignment.due,
      reason: assignment.reason,
      mine: assignment.ownerId === viewerId,
    })),
    rules: agreement.rules,
    fallbacks: agreement.fallbacks,
    changes: agreement.changes,
    createdAt: agreement.createdAt,
    confirmedAt: agreement.confirmedAt,
    approvals: signatures,
    myDecision: byMember.get(viewerId)?.decision ?? null,
    agreedCount: signatures.filter((signature) => signature.decision === "agree").length,
  };
}

export function buildTaskView(room: Room, task: Task, viewerId: string, today: string): TaskView {
  const daysLeft = diffDays(today, task.due);
  const overdue = task.doneAt === null && daysLeft < 0;
  return {
    id: task.id,
    title: task.title,
    ownerId: task.ownerId,
    ownerName: nameOf(room, task.ownerId),
    due: task.due,
    reason: task.reason,
    doneAt: task.doneAt,
    overdue,
    overdueDays: overdue ? -daysLeft : 0,
    daysLeft,
    mine: task.ownerId === viewerId,
  };
}

/** 보는 사람 본인의 가장 최근 털어놓기만 꺼낸다 */
function buildVent(room: Room, viewerId: string): VentView | null {
  const vent: Vent | undefined = room.vents.findLast((item) => item.memberId === viewerId);
  if (!vent) return null;
  return {
    id: vent.id,
    raw: vent.raw,
    empathy: vent.empathy,
    facts: vent.facts,
    translated: vent.translated,
    ruleClause: vent.ruleClause,
    ruleMessage: vent.ruleMessage,
    choice: vent.choice,
    createdAt: vent.createdAt,
  };
}

function buildJob(room: Room): JobView | null {
  if (!room.job) return null;
  if (isJobStale(room)) return { kind: room.job.kind, status: "failed", error: STALE_JOB_MESSAGE };
  return { kind: room.job.kind, status: room.job.status, error: room.job.error };
}

function buildDemo(room: Room, viewerId: string): DemoView | null {
  if (!room.demo) return null;
  return {
    visitorId: room.demo.visitorId,
    viewingAsOther: viewerId !== room.demo.visitorId,
    canApproveOthers: deriveStep(room) === "review",
    canSkipWeek: room.status === "active" && !room.demo.skipped,
    skipped: room.demo.skipped,
  };
}

export function buildRoomView(room: Room, viewerId: string): RoomView {
  const today = roomToday(room);
  const members = buildMembers(room, viewerId);
  const me = members.find((member) => member.isMe);
  if (!me) throw new Error("viewer is not a member of this room");

  const shown = currentDraft(room) ?? confirmedAgreement(room);
  const tasks = room.tasks
    .map((task) => buildTaskView(room, task, viewerId, today))
    .sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title));

  return {
    joined: true,
    code: room.code,
    name: room.name,
    deadline: room.deadline,
    today,
    daysLeft: diffDays(today, room.deadline),
    deliverables: room.deliverables,
    workItems: room.workItems.map((item) => ({
      id: item.id,
      title: item.title,
      detail: item.detail,
      effort: item.effort,
    })),
    status: room.status,
    round: room.round,
    step: deriveStep(room),
    isDemo: room.demo !== null,
    me,
    members,
    talkDoneCount: members.filter((member) => member.talkDone).length,
    talk: buildTalk(room, viewerId),
    agreement: shown ? buildAgreement(room, shown, viewerId) : null,
    tasks,
    overdueCount: tasks.filter((task) => task.overdue).length,
    messages: room.messages.map((message) => ({
      id: message.id,
      kind: message.kind,
      body: message.body,
      at: message.at,
    })),
    vent: buildVent(room, viewerId),
    job: buildJob(room),
    demo: buildDemo(room, viewerId),
    mailEnabled: isMailEnabled(),
  };
}
