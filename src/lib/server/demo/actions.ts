/**
 * 데모 전용 동작: "일주일 뒤로"와 재점검 자동 채우기.
 * 실제 방(room.demo === null)에서는 어느 것도 실행되지 않는다.
 */
import { DEMO_SKIP_DAYS } from "@/lib/config";
import { addDays, diffDays, formatDate, toKstDate } from "@/lib/format";
import type { Conversation, Room, Task, Turn } from "@/lib/types";
import { wrongStep } from "../errors";
import { newId } from "../ids";
import { roomNowIso, roomToday } from "../room/stage";
import { toSummaryFields } from "../room/talk-rules";

/** 마감 직전까지 건너뛰면 재점검할 여유가 없으므로 이만큼은 남긴다 */
const MIN_DAYS_BEFORE_DEADLINE = 3;
const LATE_BY_DAYS = 2;

function earliestOpenTask(tasks: Task[], ownerId: string): Task | null {
  return (
    tasks
      .filter((task) => task.ownerId === ownerId && task.doneAt === null)
      .sort((a, b) => a.due.localeCompare(b.due))[0] ?? null
  );
}

/**
 * 시간을 일주일쯤 앞으로 옮긴다. 한 팀원(도윤)의 가장 이른 작업만 기한을 넘긴 채로 두고,
 * 그 전에 기한이 온 다른 작업은 모두 끝난 것으로 표시한다.
 * 합의안의 기한은 AI가 매번 다르게 정하므로, 그 작업이 실제로 기한을 넘기도록 건너뛸 날짜를 맞춘다.
 */
export function skipWeek(room: Room): Room {
  const demo = room.demo;
  if (!demo) throw wrongStep("데모 방에서만 쓸 수 있어요.");
  if (room.status !== "active" || demo.skipped) throw wrongStep("합의안이 확정된 뒤에 한 번만 쓸 수 있어요.");

  const realToday = toKstDate(new Date());
  const latestAllowed = addDays(room.deadline, -MIN_DAYS_BEFORE_DEADLINE);

  // 기한을 넘길 작업: 정해 둔 팀원의 가장 이른 작업. 너무 늦은 작업이면 방문자가 아닌 다른 팀원의 작업 중에서 고른다
  const candidates = [demo.lateMemberId, ...room.members.map((member) => member.id)]
    .filter((id, index, all) => id !== demo.visitorId && all.indexOf(id) === index)
    .map((id) => earliestOpenTask(room.tasks, id))
    .filter((task): task is Task => task !== null);
  const target =
    candidates.find((task) => diffDays(addDays(task.due, LATE_BY_DAYS), latestAllowed) >= 0) ??
    [...candidates].sort((a, b) => a.due.localeCompare(b.due))[0];
  if (!target) throw wrongStep("기한을 넘길 작업이 없어요.");

  const wanted = [addDays(realToday, DEMO_SKIP_DAYS), addDays(target.due, LATE_BY_DAYS)].sort().at(-1) ?? realToday;
  const newToday = diffDays(wanted, latestAllowed) >= 0 ? wanted : latestAllowed;
  const isTargetLate = diffDays(target.due, newToday) > 0;

  const tasks = room.tasks.map((task) => {
    if (task.id === target.id) return isTargetLate ? task : { ...task, due: addDays(newToday, -LATE_BY_DAYS) };
    const isPast = diffDays(task.due, newToday) > 0;
    // 기한 당일 저녁(KST 18시)에 끝낸 것으로 적는다
    return isPast && task.doneAt === null ? { ...task, doneAt: `${task.due}T09:00:00.000Z` } : task;
  });

  return {
    ...room,
    tasks,
    demo: { ...demo, lateMemberId: target.ownerId, offsetDays: diffDays(realToday, newToday), skipped: true },
  };
}

interface Script {
  exchanges: [string, string][];
  summary: Record<string, string>;
}

/** 기한을 넘긴 팀원의 재점검 이야기 */
function lateScript(today: string): Script {
  const freeFrom = formatDate(addDays(today, 3));
  return {
    exchanges: [
      [
        "맡은 일은 지금 어디까지 됐나요?",
        "절반쯤 해 뒀어요. 지난주에 알바 대타가 갑자기 잡혀서 평일 밤에도 시간을 못 냈어요. 미리 말했어야 했는데 말을 못 꺼냈어요.",
      ],
      [
        "절반까지 해 두셨군요. 앞으로는 시간이 어떻게 될 것 같나요? 계획에서 바꾸고 싶은 것이 있으면 함께 알려 주세요.",
        `모레까지는 대타가 이어지고 ${freeFrom}부터는 밤에 시간이 돼요. 남은 부분은 그때부터 사흘이면 끝낼 수 있어요. 지금까지 정리한 자료는 오늘 바로 공유할게요. 대신 제 뒤쪽 작업 하나는 다른 사람이 맡아 주면 좋겠어요.`,
      ],
    ],
    summary: {
      progress: "맡은 작업을 절반쯤 했고 기한을 넘겼어요. 지금까지 정리한 자료는 바로 공유할 수 있어요.",
      changes: `모레까지는 일정이 꽉 차 있고, ${freeFrom}부터 평일 밤에 시간이 돼요.`,
      requests: "남은 부분의 기한을 며칠 미뤄 주면 좋겠어요. 제 뒤쪽 작업 하나는 다른 사람이 맡아 주면 좋겠어요.",
    },
  };
}

const STEADY_SCRIPTS: Script[] = [
  {
    exchanges: [
      [
        "맡은 일은 지금 어디까지 됐나요?",
        "제 건 일정대로 가고 있어요. 다만 앞 작업 결과가 있어야 다음 걸 시작할 수 있는데 그게 아직 없어서 기다리는 중이에요.",
      ],
      [
        "일정대로 진행 중이시군요. 처음과 달라진 사정이나 계획에서 바꾸고 싶은 것이 있나요?",
        "시험이 끝나서 이번 주는 여유가 있어요. 작업 하나 정도는 더 맡을 수 있어요. 그리고 기한을 못 맞출 것 같으면 미리 한마디만 해 주면 좋겠어요.",
      ],
    ],
    summary: {
      progress: "제 작업은 일정대로 하고 있어요. 앞 작업의 결과가 있어야 다음 작업을 시작할 수 있어요.",
      changes: "시험이 끝나서 이번 주는 여유가 있어요.",
      requests: "작업 하나는 더 맡을 수 있어요. 기한을 맞추기 어려우면 미리 말해 주면 좋겠어요.",
    },
  },
  {
    exchanges: [
      [
        "맡은 일은 지금 어디까지 됐나요?",
        "제 작업은 내용이 넘어와야 시작할 수 있어서 틀만 미리 잡아 뒀어요.",
      ],
      [
        "틀을 먼저 잡아 두셨군요. 처음과 달라진 사정이나 계획에서 바꾸고 싶은 것이 있나요?",
        "시간은 처음 말한 그대로예요. 내용이 넘어오는 날짜가 다시 정해지면 거기에 맞출게요. 다만 넘어오고 나서 이틀은 주면 좋겠어요.",
      ],
    ],
    summary: {
      progress: "앞 작업의 내용이 넘어와야 시작할 수 있어서 틀만 준비해 뒀어요.",
      changes: "되는 시간은 처음과 같아요.",
      requests: "내용이 넘어오는 날짜를 다시 정해 주면 맞출게요. 넘겨받은 뒤 이틀은 필요해요.",
    },
  },
];

function scriptToTalk(room: Room, memberId: string, script: Script, at: string): Conversation {
  const turns = script.exchanges.flatMap(([question, answer]): Turn[] => [
    { role: "ai", text: question, at },
    { role: "me", text: answer, at },
  ]);
  return {
    id: newId("talk"),
    memberId,
    round: room.round,
    kind: "recheck",
    turns: [...turns, { role: "ai", text: "고마워요. 말씀해 주신 내용을 정리했어요. 맞는지 확인해 주세요.", at }],
    summary: toSummaryFields("recheck", script.summary),
    done: true,
    doneAt: at,
  };
}

/**
 * 재점검이 열린 데모 방에서, 방문자를 뺀 나머지 팀원의 이야기를 미리 채운다.
 * 방문자가 이야기를 마치면 바로 수정 합의안이 (실제 AI 호출로) 만들어진다.
 */
export function fillRecheckTalks(room: Room): Room {
  const demo = room.demo;
  if (!demo || room.status !== "rechecking") return room;

  const at = roomNowIso(room);
  const today = roomToday(room);
  const already = new Set(room.conversations.filter((talk) => talk.round === room.round).map((talk) => talk.memberId));
  let steadyIndex = 0;

  const added = room.members
    .filter((member) => member.id !== demo.visitorId && !already.has(member.id))
    .map((member) => {
      if (member.id === demo.lateMemberId) return scriptToTalk(room, member.id, lateScript(today), at);
      const script = STEADY_SCRIPTS[steadyIndex % STEADY_SCRIPTS.length];
      steadyIndex += 1;
      return scriptToTalk(room, member.id, script, at);
    });

  return added.length > 0 ? { ...room, conversations: [...room.conversations, ...added] } : room;
}
