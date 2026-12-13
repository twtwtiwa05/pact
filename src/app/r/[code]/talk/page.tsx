"use client";

/**
 * 내 상황 말하기. 처음 말할 때와 계획을 다시 짤 때가 같은 화면을 쓴다.
 * 들어오면 이번 라운드의 내 대화를 시작하고(첫 질문도 실제 AI 호출), 문답 → 정리 확인 → 제출 순서로 간다.
 */
import { useEffect, useRef } from "react";
import { talkStart } from "@/lib/api-client";
import { Button, EmptyState, LinkButton, Notice, Screen, TypingDots } from "@/components/ui";
import { useAction, useRoom } from "@/components/room/RoomShell";
import { PrivacyLine } from "@/components/talk/PrivacyLine";
import { TalkConversation } from "@/components/talk/TalkConversation";
import { TalkDone } from "@/components/talk/TalkDone";
import { TalkSummary } from "@/components/talk/TalkSummary";

export default function TalkPage() {
  const { room, href } = useRoom();
  const { run, isPending, error } = useAction();
  /** 자동 시작을 이미 건 라운드. 계획을 다시 짜면서 라운드가 바뀌면 다시 시작한다 */
  const startedRound = useRef<number | null>(null);

  const talk = room.talk;
  const canStart = talk === null && room.step === "talk";
  const code = room.code;
  const round = room.round;

  useEffect(() => {
    if (!canStart || startedRound.current === round) return;
    startedRound.current = round;
    void run(() => talkStart(code));
  }, [canStart, code, round, run]);

  const handleRetry = () => {
    void run(() => talkStart(code));
  };

  const eyebrow = room.status === "rechecking" ? "계획 다시 짜기" : "내 상황 말하기";

  if (talk === null) {
    if (!canStart) {
      return (
        <Screen backHref={href()} eyebrow={eyebrow}>
          <EmptyState
            title="지금은 말하는 단계가 아니에요"
            description="방을 처음 열었을 때와 계획을 다시 짤 때만 할 수 있어요"
          >
            <LinkButton href={href()} variant="secondary">
              방으로 가기
            </LinkButton>
          </EmptyState>
        </Screen>
      );
    }

    return (
      <Screen backHref={href()} eyebrow={eyebrow} className="flex flex-col">
        <PrivacyLine />
        <div className="flex flex-1 flex-col justify-center gap-4 py-10">
          {error && !isPending ? (
            <>
              <Notice kind="error">{error}</Notice>
              <Button onClick={handleRetry}>다시 시도하기</Button>
            </>
          ) : (
            <div role="status">
              <TypingDots />
              <p className="mt-2 text-title font-bold">첫 질문을 준비하고 있어요</p>
              <p className="mt-2 text-note text-ink-soft">AI가 과제 내용을 읽는 중이에요</p>
            </div>
          )}
        </div>
      </Screen>
    );
  }

  if (talk.done) return <TalkDone talk={talk} />;
  if (talk.summary) return <TalkSummary key={`${talk.round}-${talk.kind}`} talk={talk} summary={talk.summary} />;
  return <TalkConversation key={`${talk.round}-${talk.kind}`} talk={talk} />;
}
