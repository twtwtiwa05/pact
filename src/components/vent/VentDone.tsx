"use client";

/** 네 가지 중 하나를 고른 뒤의 마무리 화면 */
import type { VentChoice } from "@/lib/view-types";
import { Button, CheckIcon, LinkButton } from "@/components/ui";

type DoneCopy = { title: string; description: string };

const DONE_COPY: Record<VentChoice, DoneCopy> = {
  keep: {
    title: "보내지 않았어요",
    description: "쓴 글은 아무에게도 가지 않았어요",
  },
  send: {
    title: "팀에 보냈어요",
    description: "다듬은 문장만 팀 소식에 올라갔어요",
  },
  rule: {
    title: "약속을 다시 알렸어요",
    description: "합의안의 약속이 팀 소식에 올라갔어요",
  },
  recheck: {
    title: "계획을 다시 짜기로 했어요",
    description: "팀원 모두에게 알림이 갔어요. 나도 지금 상황을 말해 주세요",
  },
};

type VentDoneProps = {
  choice: VentChoice;
  roomHref: string;
  newsHref: string;
  talkHref: string;
  onAgain: () => void;
};

export function VentDone({ choice, roomHref, newsHref, talkHref, onAgain }: VentDoneProps) {
  const copy = DONE_COPY[choice];

  return (
    <div className="flex flex-col pt-8">
      <span
        className="inline-flex size-14 animate-rise items-center justify-center rounded-full border-2 border-night-leaf text-night-leaf"
        aria-hidden="true"
      >
        <CheckIcon size={26} />
      </span>
      <h1 className="mt-7 animate-rise text-display font-bold text-night-ink" style={{ animationDelay: "0.06s" }}>
        {copy.title}
      </h1>
      <p className="mt-3 animate-rise text-body text-night-soft text-pretty" style={{ animationDelay: "0.12s" }}>
        {copy.description}
      </p>

      <div className="mt-10 flex animate-rise flex-col gap-2" style={{ animationDelay: "0.2s" }}>
        {choice === "recheck" && (
          <LinkButton href={talkHref} tone="night">
            내 상황 말하기
          </LinkButton>
        )}
        {(choice === "send" || choice === "rule") && (
          <LinkButton href={newsHref} tone="night">
            팀 소식 보기
          </LinkButton>
        )}
        <LinkButton href={roomHref} tone="night" variant={choice === "keep" ? "primary" : "secondary"}>
          방으로 가기
        </LinkButton>
        <Button tone="night" variant="quiet" onClick={onAgain}>
          하나 더 쓰기
        </Button>
      </div>
    </div>
  );
}
