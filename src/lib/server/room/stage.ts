/**
 * 방이 지금 어디에 있는지 읽어 내는 순수 함수들. 저장된 방을 고치지 않는다.
 */
import { DEMO_SKIP_DAYS, JOB_STALE_MS } from "@/lib/config";
import { toKstDate } from "@/lib/format";
import type { Agreement, Approval, Conversation, JobKind, Member, Room, TalkKind } from "@/lib/types";
import type { Step } from "@/lib/view-types";

const DAY_MS = 86_400_000;

/** 방 기준의 지금. 데모 방에서는 "일주일 뒤로"로 옮긴 만큼 더해진다 */
export function roomNow(room: Room): Date {
  return new Date(Date.now() + (room.demo?.offsetDays ?? 0) * DAY_MS);
}

export const roomNowIso = (room: Room): string => roomNow(room).toISOString();

/** 방 기준의 오늘 (KST, YYYY-MM-DD) */
export const roomToday = (room: Room): string => toKstDate(roomNow(room));

export const talkKindOf = (room: Room): TalkKind => (room.round === 1 ? "intro" : "recheck");

export function findMember(room: Room, memberId: string): Member | null {
  return room.members.find((member) => member.id === memberId) ?? null;
}

/** 이번 라운드의 이야기(첫 이야기 또는 재점검) */
export function roundTalks(room: Room): Conversation[] {
  return room.conversations.filter((talk) => talk.round === room.round);
}

export function myTalk(room: Room, memberId: string): Conversation | null {
  return roundTalks(room).find((talk) => talk.memberId === memberId) ?? null;
}

export function talkDoneIds(room: Room): Set<string> {
  return new Set(
    roundTalks(room)
      .filter((talk) => talk.done)
      .map((talk) => talk.memberId),
  );
}

export function allTalked(room: Room): boolean {
  const done = talkDoneIds(room);
  return room.members.every((member) => done.has(member.id));
}

/** 검토 중인 초안. 한 번에 하나만 있다 */
export function currentDraft(room: Room): Agreement | null {
  return room.agreements.find((agreement) => agreement.status === "draft") ?? null;
}

export function confirmedAgreement(room: Room): Agreement | null {
  return room.agreements.findLast((agreement) => agreement.status === "confirmed") ?? null;
}

export function approvalsFor(room: Room, agreementId: string): Approval[] {
  return room.approvals.filter((approval) => approval.agreementId === agreementId);
}

/** 초안에 달린, 아직 반영되지 않은 수정 요청 */
export function pendingRevisions(room: Room): Approval[] {
  const draft = currentDraft(room);
  if (!draft) return [];
  return approvalsFor(room, draft.id).filter((approval) => approval.decision === "revise");
}

export function deriveStep(room: Room): Step {
  if (room.status === "active") return "active";
  if (!currentDraft(room)) return allTalked(room) ? "generating" : "talk";
  return pendingRevisions(room).length > 0 ? "generating" : "review";
}

/** generating 걸음에서 돌려야 할 작업 종류. 돌릴 것이 없으면 null */
export function nextJobKind(room: Room): JobKind | null {
  if (deriveStep(room) !== "generating") return null;
  if (currentDraft(room)) return "revision";
  return room.round === 1 ? "agreement" : "recheck";
}

/** 실행 중이라고 적혀 있지만 너무 오래돼 멈춘 것으로 봐야 하는지 */
export function isJobStale(room: Room): boolean {
  if (!room.job || room.job.status !== "running") return false;
  return Date.now() - Date.parse(room.job.startedAt) > JOB_STALE_MS;
}

export function isJobRunning(room: Room): boolean {
  return room.job?.status === "running" && !isJobStale(room);
}

/** 이번 라운드에서 만든 초안 수 (수정 반영 횟수 제한에 쓴다) */
export function draftsThisRound(room: Room): number {
  return room.agreements.filter((agreement) => agreement.round === room.round).length;
}

export const DEMO_DEFAULT_SKIP = DEMO_SKIP_DAYS;
