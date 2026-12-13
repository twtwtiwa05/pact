import { readSessionMember } from "@/lib/server/auth";
import { handle, ok } from "@/lib/server/http";
import { buildLobbyView, buildRoomView } from "@/lib/server/room/view";
import { loadRoom } from "@/lib/server/store";

type Context = { params: Promise<{ code: string }> };

/** 방 상태. 입장한 사람에게는 본인 시점의 방을, 아니면 입장 화면에 필요한 최소 정보만 준다 */
export async function GET(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const { code } = await params;
    const room = await loadRoom(code);
    const member = await readSessionMember(room);
    return ok(member ? buildRoomView(room, member.id) : buildLobbyView(room));
  });
}
