"use client";

import { useState } from "react";
import type { ChangeEvent } from "react";
import { MAX_BRIEF_LENGTH, MAX_PDF_BYTES } from "@/lib/config";
import { cx, Notice, TEXTAREA_CLASS } from "@/components/ui";
import { validateFile } from "./draft";
import type { BriefDraft } from "./draft";

type Props = {
  brief: BriefDraft;
  onChange: (brief: BriefDraft) => void;
};

const MODES: { id: BriefDraft["mode"]; label: string }[] = [
  { id: "text", label: "글 붙여 넣기" },
  { id: "pdf", label: "PDF 올리기" },
];

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
}

/** 방 만들기 2단계: 과제 안내문을 글이나 PDF 로 받는다 */
export function StepBrief({ brief, onChange }: Props) {
  const [fileError, setFileError] = useState<string | null>(null);

  const handleFile = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    event.target.value = "";
    if (!picked) return;
    const problem = validateFile(picked);
    setFileError(problem);
    if (!problem) onChange({ ...brief, file: picked });
  };

  const limitMb = Math.floor(MAX_PDF_BYTES / (1024 * 1024));
  const isNearLimit = brief.text.length > MAX_BRIEF_LENGTH * 0.85;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-1 rounded-control bg-cream-deep p-1" role="group" aria-label="안내문을 넣는 방법">
        {MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            aria-pressed={brief.mode === mode.id}
            onClick={() => onChange({ ...brief, mode: mode.id })}
            className={cx(
              "h-11 rounded-[0.8rem] text-note font-semibold transition-[background-color,color,box-shadow] duration-200",
              brief.mode === mode.id ? "bg-paper text-ink shadow-card" : "text-ink-soft hover:text-ink",
            )}
          >
            {mode.label}
          </button>
        ))}
      </div>

      {brief.mode === "text" ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="brief-text" className="sr-only">
            과제 안내문
          </label>
          <textarea
            id="brief-text"
            value={brief.text}
            onChange={(event) => onChange({ ...brief, text: event.target.value })}
            rows={11}
            maxLength={MAX_BRIEF_LENGTH}
            placeholder={"예) 기말 팀 프로젝트 안내\n- 보고서 10쪽 이내, 발표 15분\n- 설문 조사 30명 이상 포함\n- 12월 28일 23:59까지 제출"}
            className={TEXTAREA_CLASS}
          />
          <p className={cx("text-right text-tiny tabular", isNearLimit ? "font-semibold text-ink" : "text-ink-faint")}>
            {brief.text.length.toLocaleString()} / {MAX_BRIEF_LENGTH.toLocaleString()}자
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <label
            className={cx(
              "flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-card border border-dashed px-6 py-10 text-center transition-colors",
              "focus-within:border-leaf hover:border-leaf",
              brief.file ? "border-leaf bg-leaf-wash" : "border-line-strong bg-paper",
            )}
          >
            <input
              type="file"
              accept=".pdf,.hwp,.hwpx,application/pdf"
              onChange={handleFile}
              className="sr-only"
              aria-label="과제 안내문 PDF 고르기"
            />
            {brief.file ? (
              <>
                <span className="max-w-full truncate text-body font-semibold">{brief.file.name}</span>
                <span className="text-tiny text-ink-soft tabular">{formatSize(brief.file.size)} · 눌러서 바꾸기</span>
              </>
            ) : (
              <>
                <span className="text-body font-semibold">PDF 파일 고르기</span>
                <span className="text-tiny text-ink-faint tabular">{limitMb}MB 이하 · 한글(hwp) 파일은 PDF로 저장해서 올려 주세요</span>
              </>
            )}
          </label>
          {fileError && <Notice kind="error">{fileError}</Notice>}
        </div>
      )}
    </div>
  );
}

/** 안내문을 읽는 동안 보이는 화면 */
export function ReadingBrief() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-7 py-16 text-center" role="status">
      <div className="w-40 rotate-[-2deg] rounded-paper bg-paper px-5 py-6 shadow-paper" aria-hidden="true">
        {[100, 82, 92, 64, 88, 48].map((width, index) => (
          <span
            key={index}
            className="mb-2.5 block h-1.5 animate-breathe rounded-full bg-line-strong last:mb-0"
            style={{ width: `${width}%`, animationDelay: `${index * 0.18}s` }}
          />
        ))}
      </div>
      <div>
        <p className="text-title font-bold">안내문을 읽고 있어요</p>
        <p className="mt-2 text-note text-ink-soft">할 일을 나누는 중이에요. 10초쯤 걸려요.</p>
      </div>
    </div>
  );
}
