"use client";

/**
 * AI와 주고받는 문답 화면. 한 번에 질문 하나만 크게 보이고, 지난 문답은 흐리게 위로 올라간다.
 * 처음 말할 때(intro)와 계획을 다시 짤 때(recheck)가 같은 화면을 쓴다.
 */
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { talkAnswer } from "@/lib/api-client";
import { MAX_ANSWER_LENGTH } from "@/lib/config";
import type { TalkView, Turn } from "@/lib/view-types";
import { Button, cx, Notice, ProgressDots, Screen, TEXTAREA_CLASS, TypingDots } from "@/components/ui";
import { useAction, useRoom } from "@/components/room/RoomShell";
import { PrivacyLine } from "./PrivacyLine";

type Props = {
  talk: TalkView;
};

const HINT: Record<TalkView["kind"], string> = {
  intro: "짧아도 돼요. 솔직할수록 합의안이 잘 맞아요.",
  recheck: "있는 그대로 써 주세요. 잘잘못은 따지지 않아요.",
};

export function TalkConversation({ talk }: Props) {
  const { room, href } = useRoom();
  const { run, isPending, error } = useAction();
  const [text, setText] = useState("");
  /** 보내는 중인 내 답. AI의 다음 질문이 올 때까지 지난 문답 끝에 흐리게 보인다 */
  const [sending, setSending] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const lastTurn = talk.turns.at(-1);
  const question = !isPending && lastTurn?.role === "ai" ? lastTurn.text : null;
  const pastTurns: Turn[] = question ? talk.turns.slice(0, -1) : talk.turns;
  const turnCount = talk.turns.length;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turnCount, isPending]);

  useEffect(() => {
    if (!isPending) inputRef.current?.focus({ preventScroll: true });
  }, [turnCount, isPending]);

  const trimmed = text.trim();
  const canSend = trimmed.length > 0 && !isPending;

  const handleSend = async () => {
    if (!canSend) return;
    setSending(trimmed);
    const next = await run(() => talkAnswer(room.code, trimmed));
    if (next) setText("");
    setSending(null);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // 한글 조합 중의 Enter 는 글자를 확정하는 것이므로 보내지 않는다
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    void handleSend();
  };

  const isNearLimit = text.length > MAX_ANSWER_LENGTH * 0.85;

  return (
    <Screen
      backHref={href()}
      eyebrow={talk.kind === "recheck" ? "계획 다시 짜기" : "내 상황 말하기"}
      aside={<ProgressDots total={talk.maxTurns} current={talk.answered} />}
      className="flex flex-col"
    >
      <PrivacyLine />

      {(pastTurns.length > 0 || sending) && (
        <ol className="mt-6 flex flex-col gap-3 text-note opacity-55" aria-label="지난 대화">
          {pastTurns.map((turn, index) => (
            <PastTurn key={`${turn.at}-${index}`} turn={turn} />
          ))}
          {sending && <PastTurn turn={{ role: "me", text: sending, at: "sending" }} />}
        </ol>
      )}

      <div className="flex flex-1 flex-col justify-center py-8">
        {question ? (
          <div key={turnCount} className="animate-rise">
            <p className="mb-2.5 text-tiny font-semibold text-leaf tabular">질문 {talk.answered + 1}</p>
            <h1 className="text-title font-bold whitespace-pre-line text-pretty">{question}</h1>
          </div>
        ) : isPending ? (
          <TypingDots />
        ) : (
          <h1 className="text-title font-bold">이어서 말해 주세요</h1>
        )}

        <div className={cx("mt-6 flex flex-col gap-2.5 transition-opacity duration-300", isPending && "opacity-50")}>
          <label htmlFor="talk-answer" className="sr-only">
            내 답
          </label>
          <textarea
            id="talk-answer"
            ref={inputRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isPending}
            rows={4}
            maxLength={MAX_ANSWER_LENGTH}
            placeholder="편하게 써 주세요"
            enterKeyHint="send"
            className={TEXTAREA_CLASS}
          />
          <div className="flex items-start justify-between gap-3 text-tiny text-ink-faint">
            <p>{HINT[talk.kind]}</p>
            {isNearLimit && (
              <p className="shrink-0 font-semibold text-ink tabular">
                {text.length}/{MAX_ANSWER_LENGTH}
              </p>
            )}
          </div>
          {error && <Notice kind="error">{error}</Notice>}
          <Button onClick={handleSend} isLoading={isPending} disabled={!canSend}>
            {isPending ? "AI가 읽는 중" : "보내기"}
          </Button>
        </div>
      </div>
      <div ref={endRef} />
    </Screen>
  );
}

type PastTurnProps = {
  turn: Turn;
};

function PastTurn({ turn }: PastTurnProps) {
  if (turn.role === "ai") {
    return <li className="whitespace-pre-line text-ink-soft">{turn.text}</li>;
  }
  return <li className="border-l-2 border-leaf pl-3 font-medium whitespace-pre-line text-ink">{turn.text}</li>;
}
