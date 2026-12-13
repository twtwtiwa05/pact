import { DAILY_LIMIT_GLOBAL, DAILY_LIMIT_PER_IP } from "@/lib/config";
import { clientIp, handle, limitPerDay, ok, originOf, readJson } from "@/lib/server/http";
import { notifyMembers } from "@/lib/server/mail";
import { buildRoom, CreateRoomSchema } from "@/lib/server/room/create";
import { getStore } from "@/lib/server/store";

/** 방 만들기. 방장이 확인한 작업 목록과 팀원 이름으로 방을 만들고 초대 메일을 보낸다 */
export async function POST(request: Request): Promise<Response> {
  return handle(request, async () => {
    const data = await readJson(request, CreateRoomSchema);
    await limitPerDay(`create:${clientIp(request)}`, DAILY_LIMIT_PER_IP.createRoom, "오늘은 방을 너무 많이 만들었어요. 내일 다시 시도해 주세요.");

    await limitPerDay("create:all", DAILY_LIMIT_GLOBAL.createRoom, "지금은 이용이 많아요. 잠시 뒤에 다시 시도해 주세요.");

    const room = buildRoom(data);
    await getStore().create(room);
    await notifyMembers(room, "invite", originOf(request));
    return ok({ code: room.code });
  });
}
