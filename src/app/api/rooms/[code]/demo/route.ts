import { z } from "zod";
import { requireMember, setSessionCookie } from "@/lib/server/auth";
import { skipWeek } from "@/lib/server/demo/actions";
import { AppError, badInput } from "@/lib/server/errors";
import { handle, ok, readJson } from "@/lib/server/http";
import { addSession, approveOthers } from "@/lib/server/room/mutations";
import { findMember } from "@/lib/server/room/stage";
import { buildRoomView } from "@/lib/server/room/view";
import { changeRoom, updateRoom } from "@/lib/server/store";

type Context = { params: Promise<{ code: string }> };

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("switch"), memberId: z.string().min(1).max(40) }),
  z.object({ action: z.literal("approve-others") }),
  z.object({ action: z.literal("skip-week") }),
]);

/**
 * 데모 전용 동작. 데모 방(room.demo 가 있는 방)에서만 받는다 — 실제 방에서는 403.
 *  - switch: 다른 팀원 시점으로 바꾼다 (서로의 원문이 보이지 않는 것을 확인하는 용도)
 *  - approve-others: 나머지 팀원을 동의 처리한다
 *  - skip-week: 일주일 뒤로 간다 (한 팀원의 작업이 기한을 넘긴 상태가 된다)
 */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const { code } = await params;
    const body = await readJson(request, Body);
    const { room, member } = await requireMember(code);
    if (!room.demo) throw new AppError("forbidden", "데모 방에서만 쓸 수 있어요.", 403);

    if (body.action === "switch") {
      if (!findMember(room, body.memberId)) throw badInput("이 방에 없는 팀원이에요.");
      const { room: next, result: token } = await updateRoom(code, (current) => {
        const session = addSession(current, body.memberId);
        return { room: session.room, result: session.token };
      });
      await setSessionCookie(code, body.memberId, token);
      return ok(buildRoomView(next, body.memberId));
    }

    const next =
      body.action === "approve-others"
        ? await changeRoom(code, (current) => approveOthers(current, member.id))
        : await changeRoom(code, skipWeek);
    return ok(buildRoomView(next, member.id));
  });
}
