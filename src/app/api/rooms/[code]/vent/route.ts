import { z } from "zod";
import { DAILY_LIMIT_GLOBAL, MAX_VENT_LENGTH } from "@/lib/config";
import type { Member, Room, Vent } from "@/lib/types";
import { replyToVent } from "@/lib/server/ai/calls";
import { requireMember } from "@/lib/server/auth";
import { fillRecheckTalks } from "@/lib/server/demo/actions";
import { tooMany } from "@/lib/server/errors";
import { handle, limitPerDay, ok, originOf, readJson } from "@/lib/server/http";
import { newId } from "@/lib/server/ids";
import { notifyMembers } from "@/lib/server/mail";
import { addVent, chooseVent, reserveAiCall } from "@/lib/server/room/mutations";
import { roomNowIso } from "@/lib/server/room/stage";
import { buildRoomView } from "@/lib/server/room/view";
import { changeRoom } from "@/lib/server/store";

export const maxDuration = 60;

type Context = { params: Promise<{ code: string }> };

const MAX_VENTS_PER_MEMBER = 20;

const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("write"),
    text: z.string().trim().min(2, "조금만 더 적어 주세요.").max(MAX_VENT_LENGTH, "글이 너무 길어요. 조금 줄여 주세요."),
  }),
  z.object({
    action: z.literal("choose"),
    ventId: z.string().min(1).max(40),
    choice: z.enum(["keep", "send", "rule", "recheck"]),
  }),
]);

/** 날것의 글을 받아 공감·사실 정리·번역된 요청 문장을 만든다. 원문은 본인 화면으로만 돌아간다 */
async function write(code: string, room: Room, member: Member, text: string): Promise<Room> {
  if (room.vents.filter((vent) => vent.memberId === member.id).length >= MAX_VENTS_PER_MEMBER) {
    throw tooMany("여기까지만 쓸 수 있어요. 남은 문제는 계획을 다시 짜면서 풀어 보세요.");
  }
  // AI를 부르기 전에 방별·전체 횟수를 먼저 센다
  await changeRoom(code, reserveAiCall);
  await limitPerDay("ai:all", DAILY_LIMIT_GLOBAL.ai, "지금은 이용이 많아요. 잠시 뒤에 다시 시도해 주세요.");
  const reply = await replyToVent(room, member, text);
  const vent: Vent = {
    id: newId("vent"),
    memberId: member.id,
    raw: text,
    ...reply,
    choice: null,
    createdAt: roomNowIso(room),
    chosenAt: null,
  };
  return changeRoom(code, (current) => addVent(current, vent));
}

/** 털어놓기: 쓰기 / 네 가지 중 고르기 */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const { code } = await params;
    const body = await readJson(request, Body);
    const { room, member } = await requireMember(code);

    if (body.action === "write") {
      return ok(buildRoomView(await write(code, room, member, body.text), member.id));
    }

    const next = await changeRoom(code, (current) =>
      fillRecheckTalks(chooseVent(current, member.id, body.ventId, body.choice)),
    );
    if (room.status !== "rechecking" && next.status === "rechecking") {
      await notifyMembers(next, "recheck", originOf(request));
    }
    return ok(buildRoomView(next, member.id));
  });
}
