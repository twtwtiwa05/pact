import { z } from "zod";
import { DAILY_LIMIT_GLOBAL, MAX_ANSWER_LENGTH, MAX_NOTE_LENGTH } from "@/lib/config";
import type { Member, Room } from "@/lib/types";
import { nextTalkTurn } from "@/lib/server/ai/calls";
import { requireMember } from "@/lib/server/auth";
import { wrongStep } from "@/lib/server/errors";
import { handle, limitPerDay, ok, readJson } from "@/lib/server/http";
import { appendExchange, reserveAiCall, startTalk, submitTalk } from "@/lib/server/room/mutations";
import { deriveStep, myTalk, roomNowIso, talkKindOf } from "@/lib/server/room/stage";
import { toSummaryFields } from "@/lib/server/room/talk-rules";
import { buildRoomView } from "@/lib/server/room/view";
import { changeRoom } from "@/lib/server/store";

export const maxDuration = 60;

type Context = { params: Promise<{ code: string }> };

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start") }),
  z.object({
    action: z.literal("answer"),
    text: z.string().trim().min(1, "답을 적어 주세요.").max(MAX_ANSWER_LENGTH, "답이 너무 길어요. 조금 줄여 주세요."),
  }),
  z.object({
    action: z.literal("submit"),
    summary: z
      .array(z.object({ key: z.string().max(40), label: z.string().max(80).optional(), value: z.string().max(MAX_NOTE_LENGTH, "정리한 내용이 너무 길어요.") }))
      .max(8),
  }),
]);

function assertTalkStep(room: Room): void {
  if (deriveStep(room) !== "talk") throw wrongStep("지금은 상황을 말하는 단계가 아니에요. 방으로 돌아가 주세요.");
}

/** AI를 부르기 전에 방별·전체 횟수를 먼저 센다. 동시에 여러 번 보내도 한도를 넘길 수 없다 */
async function spendAiCall(code: string): Promise<void> {
  await changeRoom(code, reserveAiCall);
  await limitPerDay("ai:all", DAILY_LIMIT_GLOBAL.ai, "지금은 이용이 많아요. 잠시 뒤에 다시 시도해 주세요.");
}

/** AI의 첫 질문을 받아 대화를 연다. 이미 시작했으면 그대로 돌려준다 */
async function start(code: string, room: Room, member: Member): Promise<Room> {
  if (myTalk(room, member.id)) return room;
  assertTalkStep(room);
  await spendAiCall(code);
  const turn = await nextTalkTurn(room, member, [], talkKindOf(room));
  return changeRoom(code, (current) => startTalk(current, member.id, turn.message));
}

/**
 * 답을 받아 AI의 다음 말을 얻는다. AI 호출이 실패하면 답도 저장하지 않는다 —
 * 화면에 글이 남아 있으므로 그대로 다시 보내면 된다.
 */
async function answer(code: string, room: Room, member: Member, text: string): Promise<Room> {
  const talk = myTalk(room, member.id);
  if (!talk) throw wrongStep("먼저 대화를 시작해 주세요.");
  if (talk.done || talk.summary) throw wrongStep("이미 정리까지 마쳤어요. 내용을 확인하고 제출해 주세요.");
  assertTalkStep(room);
  await spendAiCall(code);

  const turns = [...talk.turns, { role: "me" as const, text, at: roomNowIso(room) }];
  const reply = await nextTalkTurn(room, member, turns, talk.kind);
  const summary = reply.action === "wrap_up" && reply.summary ? toSummaryFields(talk.kind, reply.summary) : null;
  return changeRoom(code, (current) =>
    appendExchange(current, member.id, talk.turns.length, text, reply.message.trim(), summary),
  );
}

/** 이야기하기: 시작 / 답하기 / 정리 확인하고 제출 */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const { code } = await params;
    const body = await readJson(request, Body);
    const { room, member } = await requireMember(code);

    let next: Room;
    if (body.action === "start") next = await start(code, room, member);
    else if (body.action === "answer") next = await answer(code, room, member, body.text);
    else next = await changeRoom(code, (current) => submitTalk(current, member.id, body.summary.map((field) => ({ key: field.key, label: field.label ?? "", value: field.value }))));

    return ok(buildRoomView(next, member.id));
  });
}
