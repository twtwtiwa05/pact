/**
 * 방 홈이 "지금 할 일 하나"를 고르는 규칙. 화면과 떼어 둔 순수 함수다.
 * 방 상태(RoomView)를 받아 제목·설명·큰 버튼 하나를 정한다.
 */
import { formatDate } from "@/lib/format";
import type { JobKind, RoomView } from "@/lib/view-types";

export type ShareKind = "invite" | "agreement" | "recheck";

export type HomeAction =
  | { kind: "link"; label: string; path: string }
  | { kind: "copy"; label: string; share: ShareKind }
  | { kind: "retry"; label: string }
  | { kind: "none" };

export type HomePlan = {
  /** 제목 위의 작은 꼬리표 */
  badge: string;
  title: string;
  description: string;
  action: HomeAction;
  /** 합의안을 만드는 중이라 진행 그림을 보여 줄지 */
  isWorking: boolean;
  /** 생성 작업이 실패했는지 */
  isFailed: boolean;
};

const COPY_LABEL = "단톡용 글 복사하기";

const WORKING_TITLE: Record<JobKind, string> = {
  agreement: "합의안을 쓰고 있어요",
  revision: "수정 요청을 반영하고 있어요",
  recheck: "계획을 다시 짜고 있어요",
};

function isRecheck(room: RoomView): boolean {
  return room.status === "rechecking";
}

function badgeOf(room: RoomView): string {
  if (isRecheck(room)) return "계획 다시 짜는 중";
  if (room.step === "active") return "진행 중";
  if (room.step === "review") return "합의안 확인 중";
  if (room.step === "generating") return "합의안 쓰는 중";
  return "각자 말하는 중";
}

function planTalk(room: RoomView): Omit<HomePlan, "badge"> {
  const recheck = isRecheck(room);
  const total = room.members.length;
  const paper = recheck ? "수정 합의안" : "합의안";

  if (room.me.talkDone) {
    const everyoneDone = room.talkDoneCount >= total;
    return {
      title: "다 말했어요",
      description: everyoneDone
        ? `모두 끝났어요. 곧 ${paper}이 나와요.`
        : `${total}명 중 ${room.talkDoneCount}명 완료. 모두 끝나면 ${paper}이 바로 나와요.`,
      action: { kind: "copy", label: COPY_LABEL, share: recheck ? "recheck" : "invite" },
      isWorking: false,
      isFailed: false,
    };
  }

  const talk = room.talk;
  const hasStarted = talk !== null && talk.turns.length > 0;
  const startLabel = recheck ? "지금 상황 말하기" : "내 상황 말하기";
  const label = !hasStarted ? startLabel : talk.summary ? "정리한 내용 확인하기" : "이어서 말하기";

  return {
    title: recheck ? "지금 상황을 알려 주세요" : "먼저 내 상황을 알려 주세요",
    description: recheck
      ? "어디까지 했는지, 일정이 바뀌었는지 AI가 물어봐요. 2~3번이면 끝나요."
      : "되는 시간, 하고 싶은 일, 바라는 점을 AI가 물어봐요. 4~5번이면 끝나고, 내 답은 나와 AI만 봐요.",
    action: { kind: "link", label, path: "talk" },
    isWorking: false,
    isFailed: false,
  };
}

function planGenerating(room: RoomView): Omit<HomePlan, "badge"> {
  const fallbackKind: JobKind =
    room.agreement?.status === "draft" ? "revision" : isRecheck(room) ? "recheck" : "agreement";
  const kind = room.job?.kind ?? fallbackKind;

  if (room.job?.status === "failed") {
    return {
      title: "합의안을 만들지 못했어요",
      description: room.job.error ?? "다시 만들면 대부분 바로 돼요",
      action: { kind: "retry", label: "다시 만들기" },
      isWorking: false,
      isFailed: true,
    };
  }

  return {
    title: WORKING_TITLE[kind],
    description: "30초쯤 걸려요. 끝나면 화면이 바로 바뀌어요.",
    action: { kind: "none" },
    isWorking: true,
    isFailed: false,
  };
}

function planReview(room: RoomView): Omit<HomePlan, "badge"> {
  const paper = isRecheck(room) ? "수정 합의안" : "합의안";
  const total = room.members.length;
  const agreed = room.agreement?.agreedCount ?? 0;

  if (room.me.decision === "agree") {
    return {
      title: "동의했어요",
      description: `${total}명 중 ${agreed}명 동의. 모두 동의하면 확정돼요.`,
      action: { kind: "copy", label: COPY_LABEL, share: "agreement" },
      isWorking: false,
      isFailed: false,
    };
  }

  return {
    title: `${paper}이 나왔어요`,
    description: "읽어 보고 동의하거나 수정을 요청해 주세요",
    action: { kind: "link", label: `${paper} 읽기`, path: "agreement" },
    isWorking: false,
    isFailed: false,
  };
}

function planActive(room: RoomView): Omit<HomePlan, "badge"> {
  const total = room.tasks.length;
  const doneCount = room.tasks.filter((task) => task.doneAt !== null).length;
  const myOpen = room.tasks.filter((task) => task.mine && task.doneAt === null).length;
  const hasMine = room.tasks.some((task) => task.mine);

  let title = "합의안대로 진행 중이에요";
  if (total > 0 && doneCount === total) title = "할 일을 모두 끝냈어요";
  else if (myOpen > 0) title = `내 할 일이 ${myOpen}개 남았어요`;
  else if (hasMine) title = "내 할 일은 다 끝냈어요";

  return {
    title,
    description: `전체 ${total}개 중 ${doneCount}개 완료 · 최종 마감 ${formatDate(room.deadline)}`,
    action: { kind: "link", label: "할 일 보기", path: "board" },
    isWorking: false,
    isFailed: false,
  };
}

export function planHome(room: RoomView): HomePlan {
  const badge = badgeOf(room);
  if (room.step === "talk") return { badge, ...planTalk(room) };
  if (room.step === "generating") return { badge, ...planGenerating(room) };
  if (room.step === "review") return { badge, ...planReview(room) };
  return { badge, ...planActive(room) };
}

/** 팀 현황 위에 붙는 한 줄 */
export function teamHeadline(room: RoomView): string {
  const total = room.members.length;
  if (room.step === "talk") return `${total}명 중 ${room.talkDoneCount}명 완료`;
  if (room.step === "generating") return `${total}명 모두 완료`;
  if (room.step === "review") return `${total}명 중 ${room.agreement?.agreedCount ?? 0}명 동의`;
  return `우리 팀 ${total}명`;
}

/** 팀원 아바타 아래에 붙는 한마디와 완료 표시 */
export function memberStatus(room: RoomView, memberId: string): { label: string; isDone: boolean; isDim: boolean } {
  const member = room.members.find((candidate) => candidate.id === memberId);
  if (!member) return { label: "", isDone: false, isDim: false };

  if (room.step === "talk") {
    return member.talkDone
      ? { label: "완료", isDone: true, isDim: false }
      : { label: "아직", isDone: false, isDim: true };
  }
  if (room.step === "generating") return { label: "완료", isDone: true, isDim: false };
  if (room.step === "review") {
    return member.decision === "agree"
      ? { label: "동의", isDone: true, isDim: false }
      : { label: "확인 중", isDone: false, isDim: true };
  }

  const mine = room.tasks.filter((task) => task.ownerId === memberId);
  if (mine.length === 0) return { label: "할 일 없음", isDone: false, isDim: false };
  const done = mine.filter((task) => task.doneAt !== null).length;
  return { label: `${done}/${mine.length} 완료`, isDone: done === mine.length, isDim: false };
}
