import { DAILY_LIMIT_GLOBAL, DAILY_LIMIT_PER_IP } from "@/lib/config";
import { setSessionCookie } from "@/lib/server/auth";
import { buildDemoRoom } from "@/lib/server/demo/seed";
import { clientIp, handle, limitPerDay, ok } from "@/lib/server/http";
import { addSession } from "@/lib/server/room/mutations";
import { getStore } from "@/lib/server/store";

/**
 * 데모 체험하기. 예시 방을 방문자마다 새로 복제하고, 방문자를 네 번째 팀원으로 바로 입장시킨다.
 * 비용이 급증하지 않게 IP별·전체 하루 횟수를 제한한다.
 */
export async function POST(request: Request): Promise<Response> {
  return handle(request, async () => {
    await limitPerDay(`demo:${clientIp(request)}`, DAILY_LIMIT_PER_IP.demo, "오늘은 데모 방을 너무 많이 열었어요. 내일 다시 시도해 주세요.");
    await limitPerDay("demo:all", DAILY_LIMIT_GLOBAL.demo, "지금은 데모 이용이 많아요. 잠시 뒤에 다시 시도해 주세요.");

    const { room, visitorId } = buildDemoRoom();
    const { room: withSession, token } = addSession(room, visitorId);
    await getStore().create(withSession);
    await setSessionCookie(withSession.code, visitorId, token);
    return ok({ code: withSession.code });
  });
}
