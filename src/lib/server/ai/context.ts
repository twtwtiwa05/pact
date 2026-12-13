/**
 * AI에게 넘길 입력 글을 만든다. 방의 상태를 태그로 감싼 글 묶음으로 바꾼다.
 * 여기서 만든 글은 서버에서 모델로만 가고 화면으로는 나가지 않는다.
 */
import { diffDays, formatDate } from "@/lib/format";
import type { Agreement, Room, Turn } from "@/lib/types";
import { confirmedAgreement, currentDraft, findMember, roomToday, roundTalks } from "../room/stage";
import { summaryToText } from "../room/talk-rules";

const EFFORT_TEXT = { S: "S(반나절)", M: "M(하루 이틀)", L: "L(사흘 이상)" } as const;

export function datesBlock(room: Room): string {
  const today = roomToday(room);
  return [
    `<오늘>${today} ${formatDate(today)}</오늘>`,
    `<최종_마감>${room.deadline} ${formatDate(room.deadline)} — ${diffDays(today, room.deadline)}일 남음</최종_마감>`,
  ].join("\n");
}

export function assignmentBlock(room: Room): string {
  const deliverables = room.deliverables.length > 0 ? room.deliverables.join(", ") : "따로 적히지 않음";
  return `<과제>\n이름: ${room.name}\n산출물: ${deliverables}\n</과제>`;
}

export function workItemsBlock(room: Room): string {
  const lines = room.workItems.map((item) => {
    const before = item.dependsOn.length > 0 ? item.dependsOn.join(", ") : "없음";
    return `- id: ${item.id} | 제목: ${item.title} | 분량: ${EFFORT_TEXT[item.effort]} | 먼저 끝나야 하는 작업: ${before} | 설명: ${item.detail || "없음"}`;
  });
  return `<작업_목록>\n${lines.join("\n")}\n</작업_목록>`;
}

/** 선후 관계를 작업 이름으로만 적은 목록. 사람에게 보일 글을 쓰는 호출에서 w1 같은 내부 번호가 글에 섞이지 않게 한다 */
export function workOrderBlock(room: Room): string {
  const titleOf = new Map(room.workItems.map((item) => [item.id, item.title]));
  const lines = room.workItems.map((item) => {
    const before = item.dependsOn.flatMap((id) => titleOf.get(id) ?? []).map((title) => `'${title}'`);
    return before.length > 0
      ? `- '${item.title}' 작업은 ${before.join(", ")} 작업이 끝나야 시작할 수 있어요.`
      : `- '${item.title}' 작업은 다른 작업을 기다리지 않고 시작할 수 있어요.`;
  });
  return `<작업_목록>\n${lines.join("\n")}\n</작업_목록>`;
}

export function membersBlock(room: Room): string {
  return `<팀원>${room.members.map((member) => member.name).join(", ")}</팀원>`;
}

/** 이번 라운드에 각자가 확인하고 제출한 요약. 합의안을 만드는 호출에만 쓴다 */
export function summariesBlock(room: Room): string {
  const sections = roundTalks(room)
    .filter((talk) => talk.done && talk.summary)
    .map((talk) => `[${findMember(room, talk.memberId)?.name ?? "?"}]\n${summaryToText(talk.summary ?? [])}`);
  return `<각자의_이야기 비공개="true">\n${sections.join("\n\n")}\n</각자의_이야기>`;
}

export function agreementBlock(room: Room, agreement: Agreement, tag: string): string {
  const assignments = agreement.assignments.map((assignment) => {
    const owner = findMember(room, assignment.ownerId)?.name ?? "?";
    return `- ${assignment.workItemId} | ${assignment.title} | 담당: ${owner} | 기한: ${assignment.due} | 이유: ${assignment.reason}`;
  });
  return [
    `<${tag}>`,
    `머리말: ${agreement.preamble}`,
    "배정:",
    ...assignments,
    "팀 룰:",
    ...agreement.rules.map((rule, index) => `${index + 1}. ${rule}`),
    "못 지킬 때 조항:",
    ...agreement.fallbacks.map((clause, index) => `${index + 1}. ${clause}`),
    `</${tag}>`,
  ].join("\n");
}

/** 완료 체크 기록. 사실 근거로만 쓴다 */
export function recordsBlock(room: Room, onlyOwnerId?: string): string {
  const today = roomToday(room);
  const tasks = onlyOwnerId ? room.tasks.filter((task) => task.ownerId === onlyOwnerId) : room.tasks;
  if (tasks.length === 0) return "<완료_기록>기록 없음</완료_기록>";
  const lines = tasks.map((task) => {
    const owner = findMember(room, task.ownerId)?.name ?? "?";
    const late = diffDays(task.due, today);
    const state = task.doneAt
      ? `완료 (${task.doneAt.slice(0, 10)})`
      : late > 0
        ? `미완료, 기한에서 ${late}일 지남`
        : late === 0
          ? "미완료, 오늘이 기한"
          : `미완료, 기한까지 ${-late}일 남음`;
    return `- ${task.id} | ${task.title} | 담당: ${owner} | 기한: ${task.due} | ${state}`;
  });
  return `<완료_기록>\n${lines.join("\n")}\n</완료_기록>`;
}

export function transcriptBlock(turns: Turn[], memberName: string): string {
  if (turns.length === 0) return "<지금까지의_대화>아직 없음</지금까지의_대화>";
  const lines = turns.map((turn) => `${turn.role === "ai" ? "진행자" : memberName}: ${turn.text}`);
  return `<지금까지의_대화>\n${lines.join("\n")}\n</지금까지의_대화>`;
}

/** 지금 효력이 있는 합의안(확정본). 없으면 검토 중인 초안 */
export function standingAgreement(room: Room): Agreement | null {
  return confirmedAgreement(room) ?? currentDraft(room);
}
