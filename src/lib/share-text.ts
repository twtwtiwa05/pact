/**
 * 단톡에 붙일 알림 글. 메일이 늦거나 스팸함에 들어갈 때를 대비한 복사 버튼이 쓴다.
 * origin 은 브라우저의 window.location.origin 을 넘긴다.
 */
import { SERVICE_NAME } from "./config";

const roomUrl = (origin: string, code: string, path = ""): string => `${origin}/r/${code}${path}`;

export function inviteText(origin: string, code: string, roomName: string): string {
  return [
    `[${SERVICE_NAME}] '${roomName}' 팀 방을 만들었어요`,
    "각자 들어와서 되는 시간과 하고 싶은 일을 AI에게 말해 주세요. 내 답은 다른 팀원에게 보이지 않고, 모두 끝나면 역할·기한·팀 룰이 담긴 합의안이 나와요.",
    roomUrl(origin, code),
  ].join("\n");
}

export function agreementText(origin: string, code: string, roomName: string): string {
  return [
    `[${SERVICE_NAME}] '${roomName}' 합의안이 나왔어요`,
    "읽어 보고 동의하거나 수정을 요청해 주세요. 모두 동의하면 확정돼요.",
    roomUrl(origin, code, "/agreement"),
  ].join("\n");
}

export function recheckText(origin: string, code: string, roomName: string): string {
  return [
    `[${SERVICE_NAME}] '${roomName}' 계획을 다시 짜기로 했어요`,
    "각자 지금 상황을 AI에게 짧게 말해 주세요. 잘잘못을 따지려는 게 아니라 일정을 다시 맞추려는 거예요.",
    roomUrl(origin, code),
  ].join("\n");
}
