import { z } from "zod";
import { PIN_LENGTH } from "@/lib/config";
import { setSessionCookie } from "@/lib/server/auth";
import { handle, ok, readJson } from "@/lib/server/http";
import { joinMember } from "@/lib/server/room/mutations";
import { buildRoomView } from "@/lib/server/room/view";
import { updateRoom } from "@/lib/server/store";

type Context = { params: Promise<{ code: string }> };

const Body = z.object({
  memberId: z.string().min(1).max(40),
  pin: z.string().regex(new RegExp(`^\\d{${PIN_LENGTH}}$`), `비밀번호는 숫자 ${PIN_LENGTH}자리예요.`),
});

/** 입장. 처음이면 비밀번호를 정하고, 다시 올 때는 확인한다 */
export async function POST(request: Request, { params }: Context): Promise<Response> {
  return handle(request, async () => {
    const { code } = await params;
    const body = await readJson(request, Body);

    const { room, result } = await updateRoom(code, (current) => {
      const joined = joinMember(current, body.memberId, body.pin);
      return { room: joined.room, result: { token: joined.token, failure: joined.failure } };
    });

    // 틀린 횟수는 위에서 이미 저장됐다. 그다음에 오류를 알린다
    if (result.failure || !result.token) throw result.failure ?? new Error("join failed without reason");

    await setSessionCookie(code, body.memberId, result.token);
    return ok(buildRoomView(room, body.memberId));
  });
}
