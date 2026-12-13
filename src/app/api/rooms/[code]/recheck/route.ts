import { requireMember } from "@/lib/server/auth";
import { fillRecheckTalks } from "@/lib/server/demo/actions";
import { handle, ok, originOf } from "@/lib/server/http";
import { notifyMembers } from "@/lib/server/mail";
import { openRecheck } from "@/lib/server/room/mutations";
import { buildRoomView } from "@/lib/server/room/view";
import { changeRoom } from "@/lib/server/store";

type Context = { params: Promise<{ code: string }> };

/**
 * 재점검 열기. 팀원 누구나 열 수 있고, 전원에게 소집 알림이 간다.
 * 데모 방에서는 방문자를 뺀 나머지 팀원의 이야기가 바로 채워진다.
 */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const { code } = await params;
    const { member } = await requireMember(code);
    const room = await changeRoom(code, (current) => fillRecheckTalks(openRecheck(current)));
    await notifyMembers(room, "recheck", originOf(request));
    return ok(buildRoomView(room, member.id));
  });
}
