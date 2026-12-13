import { z } from "zod";
import { MAX_NOTE_LENGTH } from "@/lib/config";
import { requireMember } from "@/lib/server/auth";
import { badInput } from "@/lib/server/errors";
import { handle, ok, originOf, readJson } from "@/lib/server/http";
import { notifyMembers } from "@/lib/server/mail";
import { recordDecision } from "@/lib/server/room/mutations";
import { buildRoomView } from "@/lib/server/room/view";
import { changeRoom } from "@/lib/server/store";

type Context = { params: Promise<{ code: string }> };

const MIN_NOTE_LENGTH = 2;

const Body = z.object({
  decision: z.enum(["agree", "revise"]),
  note: z.string().trim().max(MAX_NOTE_LENGTH, "수정 요청이 너무 길어요. 조금 줄여 주세요.").default(""),
});

/**
 * 동의 또는 수정 요청. 전원이 동의하면 그 자리에서 확정된다.
 * 수정 요청 내용(note)은 저장만 하고, 어떤 화면 응답에도 싣지 않는다(AI 호출에만 쓴다).
 */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const { code } = await params;
    const body = await readJson(request, Body);
    const { room: before, member } = await requireMember(code);

    if (body.decision === "revise" && body.note.length < MIN_NOTE_LENGTH) {
      throw badInput("어디를 어떻게 바꾸면 좋을지 적어 주세요.");
    }
    const note = body.decision === "revise" ? body.note : "";
    const room = await changeRoom(code, (current) => recordDecision(current, member.id, body.decision, note));

    if (before.status !== "active" && room.status === "active") {
      await notifyMembers(room, "confirmed", originOf(request));
    }
    return ok(buildRoomView(room, member.id));
  });
}
