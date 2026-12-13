"use client";

/** 털어놓기 화면(어두운 톤)의 작은 조각들 */
import type { ReactNode } from "react";
import { LockIcon, Spinner, cx } from "@/components/ui";

export const NIGHT_TEXTAREA_CLASS =
  "w-full resize-none rounded-control border border-night-line bg-night-raised px-4 py-4 text-body leading-relaxed " +
  "text-night-ink outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-night-soft/70 " +
  "focus:border-night-leaf focus:shadow-[0_0_0_4px_rgb(143_192_163/0.14)]";

/** 어느 단계에서든 항상 보이는 약속 한 줄 */
export function PrivacyLine() {
  return (
    <p className="mb-7 inline-flex items-center gap-1.5 rounded-full border border-night-line bg-night-raised px-3 py-1.5 text-tiny font-medium text-night-soft">
      <LockIcon size={14} />나와 AI만 봐요
    </p>
  );
}

type NightQuoteProps = {
  children: ReactNode;
  /** 강조: 팀에 나갈 수 있는 번역된 문장 */
  isStrong?: boolean;
  /** 흐리게: 내가 쓴 원문 */
  isFaint?: boolean;
};

export function NightQuote({ children, isStrong = false, isFaint = false }: NightQuoteProps) {
  return (
    <blockquote
      className={cx(
        "whitespace-pre-wrap rounded-control border px-4 py-3.5",
        isStrong
          ? "border-night-leaf/60 bg-night-leaf/10 text-lead font-medium text-night-ink"
          : "border-night-line bg-night-raised text-note",
        isFaint ? "text-night-soft" : !isStrong && "text-night-ink",
      )}
    >
      {children}
    </blockquote>
  );
}

type SectionLabelProps = {
  children: ReactNode;
  hint?: string;
};

export function SectionLabel({ children, hint }: SectionLabelProps) {
  return (
    <div className="mb-3">
      <h2 className="text-note font-bold text-night-leaf">{children}</h2>
      {hint && <p className="mt-1 text-tiny text-night-soft">{hint}</p>}
    </div>
  );
}

type ChoiceRowProps = {
  title: string;
  description: string;
  onClick: () => void;
  isDisabled: boolean;
  isBusy?: boolean;
};

/** 네 가지 선택지 중 하나 */
export function ChoiceRow({ title, description, onClick, isDisabled, isBusy = false }: ChoiceRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled}
      className={cx(
        "flex w-full items-center gap-3 rounded-control border border-night-line bg-night-raised px-4 py-3.5 text-left",
        "transition-[border-color,transform,opacity] duration-200 ease-out hover:border-night-soft active:scale-[0.985]",
        "disabled:opacity-50 disabled:active:scale-100",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-body font-semibold text-night-ink">{title}</span>
        <span className="mt-0.5 block text-note text-night-soft text-pretty">{description}</span>
      </span>
      <span className="shrink-0 text-night-soft" aria-hidden="true">
        {isBusy ? <Spinner size={18} /> : <ChevronRight />}
      </span>
    </button>
  );
}

function ChevronRight() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
      <path d="M7.5 4.5 13 10l-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
