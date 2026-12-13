"use client";

/** 제출한 뒤의 화면. 내가 낸 정리와 AI와 나눈 대화를 나만 다시 볼 수 있다 */
import type { RoomView, TalkView } from "@/lib/view-types";
import { CheckIcon, LinkButton, Screen } from "@/components/ui";
import { useRoom } from "@/components/room/RoomShell";
import { PrivacyLine } from "./PrivacyLine";

type Props = {
  talk: TalkView;
};

function nextStepText(room: RoomView, isRecheck: boolean): string {
  const paper = isRecheck ? "수정 합의안" : "합의안";
  const total = room.members.length;
  if (room.step === "talk") {
    return `${total}명 중 ${room.talkDoneCount}명 완료. 모두 끝나면 ${paper}이 바로 나와요.`;
  }
  if (room.step === "generating") return `모두 끝났어요. 지금 ${paper}을 쓰고 있어요.`;
  if (room.step === "review") return `${paper}이 나왔어요. 방에서 읽어 보세요.`;
  return "이 내용으로 합의안이 확정됐어요";
}

export function TalkDone({ talk }: Props) {
  const { room, href } = useRoom();
  const isRecheck = talk.kind === "recheck";
  const summary = talk.summary ?? [];

  return (
    <Screen
      backHref={href()}
      eyebrow={isRecheck ? "계획 다시 짜기" : "내 상황 말하기"}
      footer={<LinkButton href={href()}>방으로 가기</LinkButton>}
    >
      <span
        className="mb-6 inline-flex size-14 animate-stamp items-center justify-center rounded-full bg-leaf text-paper"
        aria-hidden="true"
      >
        <CheckIcon size={26} />
      </span>
      <h1 className="text-title font-bold">제출했어요</h1>
      <p className="mt-2.5 text-body text-ink-soft tabular">{nextStepText(room, isRecheck)}</p>

      <section aria-label="내가 제출한 내용" className="mt-9">
        <PrivacyLine>나만 다시 볼 수 있어요</PrivacyLine>

        {summary.length > 0 && (
          <dl className="mt-4 rounded-card bg-paper px-5 shadow-card">
            {summary.map((field) => (
              <div key={field.key} className="border-b border-line py-4 last:border-b-0">
                <dt className="text-tiny font-semibold text-ink-faint">{field.label}</dt>
                <dd className="mt-1 text-note whitespace-pre-line">{field.value || "적지 않았어요"}</dd>
              </div>
            ))}
          </dl>
        )}

        {talk.turns.length > 0 && (
          <details className="group mt-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-note font-semibold text-ink-soft transition-colors hover:text-ink [&::-webkit-details-marker]:hidden">
              <svg
                width="14"
                height="14"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
                className="transition-transform duration-200 group-open:rotate-90"
              >
                <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              AI와 나눈 대화 보기
            </summary>
            <ol className="mt-3 flex flex-col gap-3 text-note">
              {talk.turns.map((turn, index) =>
                turn.role === "ai" ? (
                  <li key={`${turn.at}-${index}`} className="whitespace-pre-line text-ink-soft">
                    {turn.text}
                  </li>
                ) : (
                  <li key={`${turn.at}-${index}`} className="border-l-2 border-leaf pl-3 font-medium whitespace-pre-line">
                    {turn.text}
                  </li>
                ),
              )}
            </ol>
          </details>
        )}
      </section>
    </Screen>
  );
}
