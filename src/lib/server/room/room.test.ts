import { describe, expect, test } from "vitest";
import { MAX_AI_CALLS_PER_ROOM } from "@/lib/config";
import { addDays, diffDays, toKstDate } from "@/lib/format";
import type { Room, Vent } from "@/lib/types";
import { fillRecheckTalks, skipWeek } from "../demo/actions";
import { buildDemoRoom } from "../demo/seed";
import { AppError } from "../errors";
import type { DraftContent } from "./mutations";
import {
  addDraft,
  addVent,
  appendExchange,
  approveOthers,
  chooseVent,
  joinMember,
  openRecheck,
  recordDecision,
  reserveAiCall,
  failJob,
  setTaskDone,
  startTalk,
  submitTalk,
} from "./mutations";
import { deriveStep, nextJobKind, roomToday } from "./stage";
import { EMPTY_SUMMARY_VALUE, toSummaryFields } from "./talk-rules";
import { buildLobbyView, buildRoomView } from "./view";

const VISITOR_SECRET = "방문자만-아는-속마음-7Q";
const NOTE_SECRET = "수정요청-비밀-내용-3K";
const VENT_SECRET = "털어놓기-원문-비밀-9Z";

/** 방문자까지 이야기를 마친 방 */
function roomWithAllTalks(): { room: Room; visitorId: string } {
  const { room, visitorId } = buildDemoRoom();
  const started = startTalk(room, visitorId, "첫 질문이에요.");
  const answered = appendExchange(
    started,
    visitorId,
    1,
    VISITOR_SECRET,
    "정리했어요.",
    toSummaryFields("intro", { availability: VISITOR_SECRET, wants: "방문자-선호-비밀-5W", avoids: "", concerns: "", canDoMore: "" }),
  );
  return { room: submitTalk(answered, visitorId, []), visitorId };
}

function draftFor(room: Room, changes: string[] = []): DraftContent {
  const today = roomToday(room);
  return {
    preamble: "모두의 이야기를 바탕으로 만든 합의안이에요.",
    assignments: room.workItems.map((item, index) => ({
      workItemId: item.id,
      title: item.title,
      ownerId: room.members[index % room.members.length].id,
      due: addDays(today, 2 + index * 2),
      reason: "평일 저녁에 시간이 돼서요.",
    })),
    rules: ["단톡 질문에는 24시간 안에 답해요.", "회의는 평일 밤에 잡아요.", "내용은 발표 사흘 전까지 넘겨요."],
    fallbacks: ["기한을 못 지킬 것 같으면 하루 전까지 말해요."],
    changes,
  };
}

/** 합의안이 확정돼 진행 중인 방 */
function activeRoom(): { room: Room; visitorId: string } {
  const { room, visitorId } = roomWithAllTalks();
  const reviewing = addDraft(room, draftFor(room));
  const agreed = recordDecision(reviewing, visitorId, "agree", "");
  return { room: approveOthers(agreed, visitorId), visitorId };
}

describe("비공개 원칙: buildRoomView", () => {
  test("다른 팀원의 대화 원문과 요약은 어떤 팀원의 화면에도 나가지 않는다", () => {
    const { room, visitorId } = roomWithAllTalks();
    for (const viewer of room.members) {
      const payload = JSON.stringify(buildRoomView(room, viewer.id));
      for (const talk of room.conversations) {
        if (talk.memberId === viewer.id) continue;
        for (const turn of talk.turns.filter((item) => item.role === "me")) {
          expect(payload).not.toContain(turn.text);
        }
        // 말하지 않은 칸의 기본 문구는 누구에게나 같은 글이라 검사에서 뺀다
        for (const field of (talk.summary ?? []).filter((item) => item.value !== EMPTY_SUMMARY_VALUE)) {
          expect(payload).not.toContain(field.value);
        }
      }
    }
    // 본인의 것은 본인에게 보인다
    expect(JSON.stringify(buildRoomView(room, visitorId))).toContain(VISITOR_SECRET);
  });

  test("수정 요청 내용은 요청한 본인을 포함해 누구의 화면에도 싣지 않는다", () => {
    const { room, visitorId } = roomWithAllTalks();
    const reviewing = addDraft(room, draftFor(room));
    const requested = recordDecision(reviewing, visitorId, "revise", NOTE_SECRET);
    for (const viewer of requested.members) {
      expect(JSON.stringify(buildRoomView(requested, viewer.id))).not.toContain(NOTE_SECRET);
    }
  });

  test("누가 수정을 요청했는지는 본인에게만 보인다", () => {
    const { room, visitorId } = roomWithAllTalks();
    const reviewing = addDraft(room, draftFor(room));
    const requested = recordDecision(reviewing, visitorId, "revise", NOTE_SECRET);

    expect(buildRoomView(requested, visitorId).agreement?.myDecision).toBe("revise");
    const other = buildRoomView(requested, room.members[0].id);
    expect(JSON.stringify(other)).not.toContain('"revise"');
    expect(other.members.find((member) => member.id === visitorId)?.decision).toBeNull();
    expect(other.agreement?.approvals.find((approval) => approval.memberId === visitorId)?.at).toBeNull();
  });

  test("요약에서 본인이 지운 칸은 AI가 쓴 원래 문장으로 되돌아가지 않는다", () => {
    const { room, visitorId } = buildDemoRoom();
    const answered = appendExchange(
      startTalk(room, visitorId, "첫 질문이에요."),
      visitorId,
      1,
      "답",
      "정리했어요.",
      toSummaryFields("intro", { availability: "평일 저녁", wants: "", avoids: "", concerns: VISITOR_SECRET, canDoMore: "" }),
    );
    const submitted = submitTalk(answered, visitorId, [{ key: "concerns", label: "", value: "   " }]);
    const summary = submitted.conversations.find((talk) => talk.memberId === visitorId)?.summary ?? [];
    expect(summary.find((field) => field.key === "concerns")?.value).toBe(EMPTY_SUMMARY_VALUE);
    expect(summary.find((field) => field.key === "availability")?.value).toBe("평일 저녁");
    expect(JSON.stringify(submitted.conversations.at(-1)?.summary)).not.toContain(VISITOR_SECRET);
  });

  test("털어놓기 원문은 본인에게만 돌아오고, 팀에 보내도 번역문만 나간다", () => {
    const { room, visitorId } = activeRoom();
    const vent: Vent = {
      id: "vent_1",
      memberId: visitorId,
      raw: VENT_SECRET,
      empathy: "속상했겠어요.",
      facts: ["자료 조사는 기한에서 이틀 지났어요."],
      translated: "자료 조사가 늦어져 제 작업을 시작하지 못했어요. 목요일까지 공유해 주면 좋겠어요.",
      ruleClause: null,
      ruleMessage: null,
      choice: null,
      createdAt: new Date().toISOString(),
      chosenAt: null,
    };
    const sent = chooseVent(addVent(room, vent), visitorId, vent.id, "send");

    expect(sent.messages.at(-1)?.body).toBe(vent.translated);
    for (const viewer of sent.members) {
      const payload = JSON.stringify(buildRoomView(sent, viewer.id));
      expect(payload.includes(VENT_SECRET)).toBe(viewer.id === visitorId);
    }
  });

  test("털고 끝내면 팀 소식에 아무것도 올라가지 않는다", () => {
    const { room, visitorId } = activeRoom();
    const vent: Vent = {
      id: "vent_2",
      memberId: visitorId,
      raw: VENT_SECRET,
      empathy: "",
      facts: [],
      translated: "번역문",
      ruleClause: null,
      ruleMessage: null,
      choice: null,
      createdAt: new Date().toISOString(),
      chosenAt: null,
    };
    const before = addVent(room, vent);
    const kept = chooseVent(before, visitorId, vent.id, "keep");
    expect(kept.messages).toEqual(before.messages);
  });

  test("입장 전 화면에는 이름과 입장 여부만 나간다", () => {
    const { room } = roomWithAllTalks();
    const payload = JSON.stringify(buildLobbyView(room));
    expect(payload).not.toContain("@");
    expect(payload).not.toContain("sessionHashes");
    expect(payload).not.toContain(VISITOR_SECRET);
  });

  test("화면 응답에 이메일·비밀번호 해시·세션이 없다", () => {
    const { room, visitorId } = roomWithAllTalks();
    const joined = joinMember(room, visitorId, "1234").room;
    const payload = JSON.stringify(buildRoomView(joined, visitorId));
    expect(payload).not.toContain("example.com");
    expect(payload).not.toContain("pinHash");
    expect(payload).not.toContain("sessionHashes");
  });
});

describe("방의 걸음", () => {
  test("전원이 마치기 전에는 talk, 마치면 generating, 초안이 오면 review", () => {
    const { room: seeded } = buildDemoRoom();
    expect(deriveStep(seeded)).toBe("talk");
    expect(nextJobKind(seeded)).toBeNull();

    const { room } = roomWithAllTalks();
    expect(deriveStep(room)).toBe("generating");
    expect(nextJobKind(room)).toBe("agreement");

    const reviewing = addDraft(room, draftFor(room));
    expect(reviewing.status).toBe("reviewing");
    expect(deriveStep(reviewing)).toBe("review");
  });

  test("수정 요청이 들어오면 바로 수정 반영 단계가 되고, 새 초안은 동의를 처음부터 받는다", () => {
    const { room, visitorId } = roomWithAllTalks();
    const reviewing = addDraft(room, draftFor(room));
    const agreedByOther = recordDecision(reviewing, room.members[0].id, "agree", "");
    const requested = recordDecision(agreedByOther, visitorId, "revise", NOTE_SECRET);
    expect(deriveStep(requested)).toBe("generating");
    expect(nextJobKind(requested)).toBe("revision");
    expect(() => recordDecision(requested, room.members[1].id, "agree", "")).toThrow(AppError);

    const revised = addDraft(requested, draftFor(requested, ["기한을 옮겼어요."]));
    expect(deriveStep(revised)).toBe("review");
    expect(buildRoomView(revised, visitorId).agreement?.revision).toBe(2);
    expect(buildRoomView(revised, visitorId).agreement?.agreedCount).toBe(0);
  });

  test("수정 반영이 실패해 멈추면, 요청을 거두고 동의로 바꿔 검토 단계로 돌아갈 수 있다", () => {
    const { room, visitorId } = roomWithAllTalks();
    const reviewing = addDraft(room, draftFor(room));
    const requested = recordDecision(reviewing, visitorId, "revise", NOTE_SECRET);
    const stuck = failJob(requested, "revision", "실패했어요.");
    expect(deriveStep(stuck)).toBe("generating");
    // 멈춘 동안에도 새 수정 요청은 받지 않는다
    expect(() => recordDecision(stuck, room.members[0].id, "revise", "다른 요청")).toThrow(AppError);

    const withdrawn = recordDecision(stuck, visitorId, "agree", "");
    expect(deriveStep(withdrawn)).toBe("review");
    expect(withdrawn.job).toBeNull();
  });

  test("AI 호출 횟수는 부르기 전에 세고, 한도를 넘으면 막는다", () => {
    const { room } = buildDemoRoom();
    expect(reserveAiCall(room).aiCalls).toBe(1);
    expect(() => reserveAiCall({ ...room, aiCalls: MAX_AI_CALLS_PER_ROOM })).toThrow(AppError);
  });

  test("전원이 동의하면 확정되고 작업 보드가 생긴다", () => {
    const { room, visitorId } = activeRoom();
    expect(room.status).toBe("active");
    expect(room.tasks).toHaveLength(room.workItems.length);
    const view = buildRoomView(room, visitorId);
    expect(view.step).toBe("active");
    expect(view.agreement?.status).toBe("confirmed");
    expect(view.agreement?.agreedCount).toBe(room.members.length);
  });

  test("완료 체크는 담당자 본인만 할 수 있다", () => {
    const { room } = activeRoom();
    const task = room.tasks[0];
    const other = room.members.find((member) => member.id !== task.ownerId);
    expect(() => setTaskDone(room, other?.id ?? "", task.id, true)).toThrow(AppError);
    expect(setTaskDone(room, task.ownerId, task.id, true).tasks[0].doneAt).not.toBeNull();
  });

  test("재점검으로 수정 합의안이 확정돼도 끝낸 작업의 완료 기록은 남는다", () => {
    const { room, visitorId } = activeRoom();
    const task = room.tasks[0];
    const done = setTaskDone(room, task.ownerId, task.id, true);
    const opened = fillRecheckTalks(openRecheck(done));
    expect(opened.round).toBe(2);
    expect(opened.status).toBe("rechecking");
    expect(deriveStep(opened)).toBe("talk");

    const talked = submitTalk(
      appendExchange(
        startTalk(opened, visitorId, "어디까지 됐나요?"),
        visitorId,
        1,
        "절반 했어요",
        "정리했어요.",
        toSummaryFields("recheck", { progress: "절반", changes: "", requests: "" }),
      ),
      visitorId,
      [],
    );
    expect(nextJobKind(talked)).toBe("recheck");

    const reviewing = addDraft(talked, draftFor(talked, ["기한을 옮겼어요."]));
    expect(reviewing.status).toBe("rechecking");
    const confirmed = approveOthers(recordDecision(reviewing, visitorId, "agree", ""), visitorId);
    expect(confirmed.status).toBe("active");
    expect(confirmed.tasks.find((item) => item.id === task.id)?.doneAt).not.toBeNull();
    expect(confirmed.agreements.filter((agreement) => agreement.status === "confirmed")).toHaveLength(1);
  });
});

describe("입장", () => {
  test("처음에는 비밀번호를 정하고, 다시 올 때는 같은 번호만 통과한다", () => {
    const { room, visitorId } = buildDemoRoom();
    const first = joinMember(room, visitorId, "1234");
    expect(first.token).not.toBeNull();
    expect(joinMember(first.room, visitorId, "1234").failure).toBeNull();
    expect(joinMember(first.room, visitorId, "0000").failure?.code).toBe("wrong_pin");
  });

  test("여러 번 틀리면 잠긴다", () => {
    const { room, visitorId } = buildDemoRoom();
    let current = joinMember(room, visitorId, "1234").room;
    let last: AppError | null = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const result = joinMember(current, visitorId, "9999");
      current = result.room;
      last = result.failure;
    }
    expect(last?.code).toBe("locked");
    expect(() => joinMember(current, visitorId, "1234")).toThrow(AppError);
  });

  test("다시 잠길 때마다 잠금 시간이 길어진다", () => {
    const { room, visitorId } = buildDemoRoom();
    let current = joinMember(room, visitorId, "1234").room;
    const lockMinutes: number[] = [];
    for (let cycle = 0; cycle < 3; cycle += 1) {
      for (let attempt = 0; attempt < 5; attempt += 1) current = joinMember(current, visitorId, "9999").room;
      const member = current.members.find((item) => item.id === visitorId);
      lockMinutes.push(Math.round((Date.parse(member?.lockedUntil ?? "") - Date.now()) / 60_000));
      // 잠금이 풀린 것으로 치고 다음 주기로 간다
      current = { ...current, members: current.members.map((item) => (item.id === visitorId ? { ...item, lockedUntil: null } : item)) };
    }
    expect(lockMinutes).toEqual([5, 10, 20]);
  });
});

describe("데모: 일주일 뒤로", () => {
  test("방문자가 아닌 한 팀원의 작업 하나만 기한을 넘기고, 그 전 작업은 끝난 것으로 표시된다", () => {
    const { room, visitorId } = activeRoom();
    const skipped = skipWeek(room);
    const view = buildRoomView(skipped, visitorId);
    const overdue = view.tasks.filter((task) => task.overdue);

    expect(skipped.demo?.skipped).toBe(true);
    expect(diffDays(toKstDate(new Date()), view.today)).toBeGreaterThanOrEqual(7);
    expect(overdue).toHaveLength(1);
    expect(overdue[0].ownerId).not.toBe(visitorId);
    expect(overdue[0].ownerId).toBe(skipped.demo?.lateMemberId);
    expect(diffDays(view.today, view.deadline)).toBeGreaterThanOrEqual(3);
    expect(() => skipWeek(skipped)).toThrow(AppError);
  });

  test("재점검이 열리면 방문자를 뺀 나머지의 이야기가 채워진다", () => {
    const { room, visitorId } = activeRoom();
    const opened = fillRecheckTalks(openRecheck(skipWeek(room)));
    const view = buildRoomView(opened, visitorId);
    expect(view.talkDoneCount).toBe(room.members.length - 1);
    expect(view.me.talkDone).toBe(false);
    expect(view.talk).toBeNull();
  });
});
