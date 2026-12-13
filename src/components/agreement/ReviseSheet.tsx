"use client";

/** 수정 요청을 쓰는 바닥 시트. 쓴 내용은 AI에게만 전달된다 */
import { useState } from "react";
import { MAX_NOTE_LENGTH } from "@/lib/config";
import { Button, LockIcon, Notice, Sheet, TEXTAREA_CLASS } from "@/components/ui";

const MIN_NOTE_LENGTH = 4;

type ReviseSheetProps = {
  isOpen: boolean;
  isPending: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (note: string) => void;
};

export function ReviseSheet({ isOpen, isPending, error, onClose, onSubmit }: ReviseSheetProps) {
  const [note, setNote] = useState("");
  const trimmed = note.trim();
  const canSubmit = trimmed.length >= MIN_NOTE_LENGTH && !isPending;

  return (
    <Sheet isOpen={isOpen} onClose={onClose} title="어디를 바꿀까요?">
      <p className="mb-4 text-note text-ink-soft">
        요청한 곳만 고치고 나머지는 그대로 둬요
      </p>
      <label htmlFor="revise-note" className="sr-only">
        수정 요청 내용
      </label>
      <textarea
        id="revise-note"
        rows={5}
        maxLength={MAX_NOTE_LENGTH}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="예) 발표 자료 기한을 이틀만 미루고 싶어요"
        className={TEXTAREA_CLASS}
        autoFocus
      />
      <div className="mt-2 flex items-center justify-between text-tiny text-ink-faint">
        <span className="inline-flex items-center gap-1.5">
          <LockIcon size={13} />AI만 봐요
        </span>
        <span className="tabular">
          {note.length}/{MAX_NOTE_LENGTH}
        </span>
      </div>

      {error && (
        <div className="mt-4">
          <Notice kind="error">{error}</Notice>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-2">
        <Button onClick={() => onSubmit(trimmed)} disabled={!canSubmit} isLoading={isPending}>
          요청하기
        </Button>
        <Button variant="quiet" onClick={onClose} disabled={isPending}>
          취소
        </Button>
      </div>
    </Sheet>
  );
}
