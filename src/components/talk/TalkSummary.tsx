"use client";

/** 대화의 마지막 단계: AI가 정리한 내용을 본인이 확인하고(고치고) 제출한다 */
import { useState } from "react";
import { talkSubmit } from "@/lib/api-client";
import { MAX_NOTE_LENGTH } from "@/lib/config";
import type { SummaryField, TalkView } from "@/lib/view-types";
import { Button, Heading, Notice, ProgressDots, Screen, TEXTAREA_CLASS } from "@/components/ui";
import { useAction, useRoom } from "@/components/room/RoomShell";
import { PrivacyLine } from "./PrivacyLine";

type Props = {
  talk: TalkView;
  summary: SummaryField[];
};

const CHARS_PER_LINE = 22;

function rowsFor(value: string): number {
  const lines = value.split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / CHARS_PER_LINE)), 0);
  return Math.min(7, Math.max(2, lines));
}

export function TalkSummary({ talk, summary }: Props) {
  const { room, href } = useRoom();
  const { run, isPending, error } = useAction();
  const [fields, setFields] = useState<SummaryField[]>(summary);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleChange = (key: string, value: string) => {
    setLocalError(null);
    setFields((previous) => previous.map((field) => (field.key === key ? { ...field, value } : field)));
  };

  const handleSubmit = async () => {
    const cleaned = fields.map((field) => ({ ...field, value: field.value.trim() }));
    if (cleaned.every((field) => field.value.length === 0)) {
      setLocalError("모두 비어 있어요. 한 가지는 적어 주세요.");
      return;
    }
    await run(() => talkSubmit(room.code, cleaned));
  };

  const shownError = localError ?? error;

  return (
    <Screen
      backHref={href()}
      eyebrow={talk.kind === "recheck" ? "계획 다시 짜기" : "내 상황 말하기"}
      aside={<ProgressDots total={talk.maxTurns} current={talk.maxTurns} />}
      footer={
        <>
          {shownError && <Notice kind="error">{shownError}</Notice>}
          <Button onClick={handleSubmit} isLoading={isPending}>
            {isPending ? "제출하는 중" : "이대로 제출하기"}
          </Button>
        </>
      }
    >
      <div className="mb-6">
        <PrivacyLine>이 정리도 나와 AI만 봐요</PrivacyLine>
      </div>
      <Heading
        title="이렇게 정리했어요"
        description="틀린 곳은 바로 고쳐 주세요. 합의안은 이 내용으로 만들어요."
      />

      <ol className="flex flex-col gap-5">
        {fields.map((field) => (
          <li key={field.key} className="flex flex-col gap-2">
            <label htmlFor={`summary-${field.key}`} className="text-note font-semibold">
              {field.label}
            </label>
            <textarea
              id={`summary-${field.key}`}
              value={field.value}
              onChange={(event) => handleChange(field.key, event.target.value)}
              rows={rowsFor(field.value)}
              maxLength={MAX_NOTE_LENGTH}
              disabled={isPending}
              placeholder="없으면 비워 두세요"
              className={TEXTAREA_CLASS}
            />
          </li>
        ))}
      </ol>
    </Screen>
  );
}
