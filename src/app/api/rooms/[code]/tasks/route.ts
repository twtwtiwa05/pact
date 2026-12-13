import { z } from "zod";
import { requireMember } from "@/lib/server/auth";
import { handle, ok, readJson } from "@/lib/server/http";
import { setTaskDone } from "@/lib/server/room/mutations";
import { buildRoomView } from "@/lib/server/room/view";
import { changeRoom } from "@/lib/server/store";

type Context = { params: Promise<{ code: string }> };

const Body = z.object({
  taskId: z.string().min(1).max(40),
  done: z.boolean(),
});

/** 완료 체크. 담당자 본인만 자기 작업을 체크하거나 되돌릴 수 있다 */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const { code } = await params;
    const body = await readJson(request, Body);
    const { member } = await requireMember(code);
    const room = await changeRoom(code, (current) => setTaskDone(current, member.id, body.taskId, body.done));
    return ok(buildRoomView(room, member.id));
  });
}
