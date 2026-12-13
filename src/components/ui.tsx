"use client";

/**
 * 공용 UI 조각. 모든 화면이 여기 것만 써서 같은 결을 유지한다.
 * tone="night" 는 털어놓기 화면(어두운 톤) 전용이다.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

export type Tone = "day" | "night";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

// ── 버튼 ─────────────────────────────────────────────────────

type ButtonVariant = "primary" | "secondary" | "quiet";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  tone?: Tone;
  isLoading?: boolean;
  /** 기본은 가로를 꽉 채운다 */
  isInline?: boolean;
  children: ReactNode;
};

const BUTTON_BASE =
  "relative inline-flex items-center justify-center gap-2 rounded-control font-semibold tracking-[-0.01em] " +
  "transition-[transform,background-color,box-shadow,opacity,border-color] duration-200 ease-out " +
  "active:scale-[0.975] disabled:opacity-40 disabled:active:scale-100 select-none";

const BUTTON_STYLE: Record<Tone, Record<ButtonVariant, string>> = {
  day: {
    primary:
      "h-14 px-6 text-body bg-leaf text-paper shadow-[0_10px_22px_-14px_rgb(35_83_60/0.9)] hover:bg-leaf-deep",
    secondary:
      "h-14 px-6 text-body bg-paper text-ink border border-line-strong hover:border-ink-faint hover:bg-white",
    quiet: "h-11 px-3 text-note text-ink-soft hover:text-ink underline decoration-line-strong underline-offset-4",
  },
  night: {
    primary: "h-14 px-6 text-body bg-night-leaf text-night hover:bg-[#a3cfb4]",
    secondary:
      "h-14 px-6 text-body bg-night-raised text-night-ink border border-night-line hover:border-night-soft",
    quiet:
      "h-11 px-3 text-note text-night-soft hover:text-night-ink underline decoration-night-line underline-offset-4",
  },
};

export function Button({
  variant = "primary",
  tone = "day",
  isLoading = false,
  isInline = false,
  className,
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={cx(BUTTON_BASE, BUTTON_STYLE[tone][variant], !isInline && "w-full", className)}
      {...rest}
    >
      {isLoading && <Spinner size={18} />}
      <span className={cx(isLoading && "opacity-80")}>{children}</span>
    </button>
  );
}

type LinkButtonProps = {
  href: string;
  variant?: ButtonVariant;
  tone?: Tone;
  isInline?: boolean;
  className?: string;
  children: ReactNode;
};

/** 버튼처럼 생긴 링크 (화면 이동용) */
export function LinkButton({
  href,
  variant = "primary",
  tone = "day",
  isInline = false,
  className,
  children,
}: LinkButtonProps) {
  return (
    <Link href={href} className={cx(BUTTON_BASE, BUTTON_STYLE[tone][variant], !isInline && "w-full", className)}>
      {children}
    </Link>
  );
}

// ── 로딩 ─────────────────────────────────────────────────────

export function Spinner({ size = 22 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className="animate-spin"
      role="status"
      aria-label="불러오는 중"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.22" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** AI가 답을 쓰는 동안 보이는 세 점 */
export function TypingDots({ tone = "day" }: { tone?: Tone }) {
  const color = tone === "night" ? "bg-night-soft" : "bg-ink-faint";
  return (
    <span className="inline-flex items-center gap-1.5 py-2" role="status" aria-label="AI가 생각하고 있어요">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className={cx("size-2 rounded-full animate-dot", color)}
          style={{ animationDelay: `${index * 0.16}s` }}
        />
      ))}
    </span>
  );
}

// ── 화면 뼈대 ──────────────────────────────────────────────────

type ScreenProps = {
  children: ReactNode;
  /** 왼쪽 위 뒤로 가기 링크 */
  backHref?: string;
  backLabel?: string;
  /** 위쪽 가운데 작은 글씨 (예: 방 이름) */
  eyebrow?: ReactNode;
  /** 오른쪽 위 조각 */
  aside?: ReactNode;
  /** 화면 아래에 붙는 버튼 영역 */
  footer?: ReactNode;
  tone?: Tone;
  className?: string;
};

/**
 * 한 화면의 뼈대. 좁은 한 단, 위쪽 얇은 바, 아래쪽에 붙는 버튼 영역.
 * 데모 띠가 있을 때를 대비해 아래 여백은 --demo-bar 변수만큼 더 띄운다.
 */
export function Screen({
  children,
  backHref,
  backLabel = "방으로",
  eyebrow,
  aside,
  footer,
  tone = "day",
  className,
}: ScreenProps) {
  const isNight = tone === "night";
  return (
    <div className="flex min-h-dvh flex-col" style={{ paddingBottom: "var(--demo-bar, 0px)" }}>
      <header className="column flex h-14 shrink-0 items-center justify-between">
        {backHref ? (
          <Link
            href={backHref}
            className={cx(
              "-ml-2 inline-flex h-11 items-center gap-1 rounded-chip px-2 text-note font-medium transition-colors",
              isNight ? "text-night-soft hover:text-night-ink" : "text-ink-soft hover:text-ink",
            )}
          >
            <ChevronLeft />
            {backLabel}
          </Link>
        ) : (
          <span />
        )}
        {eyebrow && (
          <span
            className={cx(
              "max-w-[55%] truncate text-tiny font-medium",
              isNight ? "text-night-soft" : "text-ink-faint",
            )}
          >
            {eyebrow}
          </span>
        )}
        <span className="flex min-w-8 justify-end">{aside}</span>
      </header>

      <main className={cx("column flex-1 animate-rise pb-8 pt-3", className)}>{children}</main>

      {footer && (
        <div
          className={cx(
            "sticky bottom-0 z-10 pt-3 pb-safe backdrop-blur-md",
            isNight ? "bg-night/85" : "bg-cream/85",
          )}
          style={{ bottom: "var(--demo-bar, 0px)" }}
        >
          <div className="column flex flex-col gap-2">{footer}</div>
        </div>
      )}
    </div>
  );
}

export function ChevronLeft() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M12.5 4.5 7 10l5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CheckIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="m4.5 10.5 3.6 3.6 7.4-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function LockIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="4" y="9" width="12" height="8" rx="2.2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M6.8 9V6.7a3.2 3.2 0 0 1 6.4 0V9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

/** 화면 제목 묶음: 큰 제목 + 설명 */
export function Heading({
  title,
  description,
  tone = "day",
  size = "title",
}: {
  title: ReactNode;
  description?: ReactNode;
  tone?: Tone;
  size?: "display" | "title";
}) {
  return (
    <div className="mb-7">
      <h1 className={cx("font-bold text-balance", size === "display" ? "text-display" : "text-title")}>{title}</h1>
      {description && (
        <p className={cx("mt-2.5 text-body text-pretty", tone === "night" ? "text-night-soft" : "text-ink-soft")}>
          {description}
        </p>
      )}
    </div>
  );
}

// ── 아바타 ────────────────────────────────────────────────────

const AVATAR_COLORS = ["#dccaa5", "#b9cdb6", "#c9c3da", "#e4c6b2", "#b6cad5", "#d6d2a2"] as const;
const AVATAR_SIZE = { sm: "size-8 text-tiny", md: "size-11 text-note", lg: "size-14 text-lead" } as const;

type AvatarProps = {
  name: string;
  /** 팀원 목록에서의 순서. 색을 고르는 데 쓴다 */
  index: number;
  size?: keyof typeof AVATAR_SIZE;
  /** 오른쪽 아래 완료 표시 */
  isDone?: boolean;
  /** 흐리게 (아직 하지 않은 사람) */
  isDim?: boolean;
};

/** 이름 첫 글자 아바타 */
export function Avatar({ name, index, size = "md", isDone = false, isDim = false }: AvatarProps) {
  return (
    <span className="relative inline-flex shrink-0">
      <span
        className={cx(
          "inline-flex items-center justify-center rounded-full font-bold text-ink transition-opacity duration-300",
          AVATAR_SIZE[size],
          isDim && "opacity-45",
        )}
        style={{ backgroundColor: AVATAR_COLORS[index % AVATAR_COLORS.length] }}
        aria-hidden="true"
      >
        {name.slice(0, 1)}
      </span>
      {isDone && (
        <span className="absolute -bottom-0.5 -right-0.5 inline-flex size-[1.15rem] items-center justify-center rounded-full bg-leaf text-paper ring-2 ring-cream animate-fade">
          <CheckIcon size={11} />
        </span>
      )}
    </span>
  );
}

// ── 진행 점 ───────────────────────────────────────────────────

/** 이야기하기 위쪽의 진행 표시. current 는 0부터 */
export function ProgressDots({ total, current, tone = "day" }: { total: number; current: number; tone?: Tone }) {
  const on = tone === "night" ? "bg-night-leaf" : "bg-leaf";
  const off = tone === "night" ? "bg-night-line" : "bg-line-strong";
  return (
    <div
      className="flex items-center gap-1.5"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(current, total)}
      aria-label={`${total}단계 중 ${Math.min(current + 1, total)}단계`}
    >
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cx(
            "h-1.5 rounded-full transition-all duration-500 ease-out",
            index < current ? `w-1.5 ${on}` : index === current ? `w-6 ${on}` : `w-1.5 ${off}`,
          )}
        />
      ))}
    </div>
  );
}

// ── 카드 · 칩 · 알림 ────────────────────────────────────────────

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cx("rounded-card border border-line bg-paper p-5 shadow-card", className)}>{children}</section>
  );
}

type ChipKind = "plain" | "leaf" | "warn" | "night";

const CHIP_STYLE: Record<ChipKind, string> = {
  plain: "bg-cream-deep text-ink-soft",
  leaf: "bg-leaf-soft text-leaf-deep",
  warn: "bg-warn-soft text-warn",
  night: "bg-night-raised text-night-soft border border-night-line",
};

export function Chip({ children, kind = "plain" }: { children: ReactNode; kind?: ChipKind }) {
  return (
    <span
      className={cx(
        "inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-chip px-2 text-tiny font-semibold",
        CHIP_STYLE[kind],
      )}
    >
      {children}
    </span>
  );
}

type NoticeProps = {
  children: ReactNode;
  /** info: 안내, error: 실패 안내(경고색은 쓰지 않는다 — 경고색은 기한 지난 작업 전용) */
  kind?: "info" | "error";
  tone?: Tone;
  actionLabel?: string;
  onAction?: () => void;
};

/** 화면 안에 놓이는 안내/오류 상자. 오류에는 다시 시도 버튼을 붙일 수 있다 */
export function Notice({ children, kind = "info", tone = "day", actionLabel, onAction }: NoticeProps) {
  const style =
    tone === "night"
      ? "bg-night-raised border-night-line text-night-ink"
      : kind === "error"
        ? "bg-paper border-ink/25 text-ink"
        : "bg-leaf-wash border-leaf-soft text-ink";
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cx("flex items-start gap-3 rounded-control border px-4 py-3.5 text-note animate-fade", style)}
    >
      <span className="mt-[0.1rem] shrink-0 font-bold" aria-hidden="true">
        {kind === "error" ? "!" : "·"}
      </span>
      <div className="flex-1">{children}</div>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="shrink-0 font-semibold underline underline-offset-4">
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/** 빈 상태 */
export function EmptyState({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="text-lead font-semibold">{title}</p>
      {description && <p className="mt-2 text-note text-ink-soft">{description}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

/** 화면 전체 로딩 */
export function LoadingScreen({ message = "불러오고 있어요" }: { message?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 text-ink-soft">
      <Spinner size={26} />
      <p className="text-note">{message}</p>
    </div>
  );
}

/** 화면 전체 오류 */
export function ErrorScreen({
  title,
  description,
  actionLabel,
  onAction,
  href,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  href?: string;
}) {
  return (
    <div className="column flex min-h-dvh flex-col justify-center py-16">
      <p className="text-title font-bold">{title}</p>
      {description && <p className="mt-3 text-body text-ink-soft">{description}</p>}
      <div className="mt-8 flex flex-col gap-2">
        {actionLabel && onAction && <Button onClick={onAction}>{actionLabel}</Button>}
        {href && (
          <LinkButton href={href} variant="secondary">
            처음으로 가기
          </LinkButton>
        )}
      </div>
    </div>
  );
}

// ── 입력 ─────────────────────────────────────────────────────

type FieldProps = {
  label: string;
  hint?: string;
  error?: string | null;
  htmlFor: string;
  children: ReactNode;
};

export function Field({ label, hint, error, htmlFor, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-note font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-tiny font-medium text-ink" role="alert">
          {error}
        </p>
      ) : (
        hint && <p className="text-tiny text-ink-faint">{hint}</p>
      )}
    </div>
  );
}

/** 입력창 공통 모양. <input className={INPUT_CLASS} /> 처럼 쓴다 */
export const INPUT_CLASS =
  "h-14 w-full rounded-control border border-line-strong bg-paper px-4 text-body outline-none " +
  "transition-[border-color,box-shadow] duration-200 focus:border-leaf focus:shadow-[0_0_0_4px_rgb(47_107_79/0.12)]";

export const TEXTAREA_CLASS =
  "w-full resize-none rounded-control border border-line-strong bg-paper px-4 py-3.5 text-body leading-relaxed outline-none " +
  "transition-[border-color,box-shadow] duration-200 focus:border-leaf focus:shadow-[0_0_0_4px_rgb(47_107_79/0.12)]";

// ── 복사 버튼 ──────────────────────────────────────────────────

type CopyButtonProps = {
  /** 복사할 글 */
  text: string;
  label: string;
  copiedLabel?: string;
  variant?: ButtonVariant;
  tone?: Tone;
  isInline?: boolean;
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // 권한이 없거나 오래된 브라우저: 임시 textarea 로 복사한다
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  }
}

/** 단톡에 붙일 문구나 링크를 복사한다 */
export function CopyButton({
  text,
  label,
  copiedLabel = "복사했어요",
  variant = "secondary",
  tone = "day",
  isInline = false,
}: CopyButtonProps) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const handleClick = async () => {
    const copied = await copyText(text);
    setState(copied ? "copied" : "failed");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2200);
  };

  return (
    <Button variant={variant} tone={tone} isInline={isInline} onClick={handleClick} aria-live="polite">
      {state === "copied" ? (
        <span className="inline-flex items-center gap-1.5">
          <CheckIcon />
          {copiedLabel}
        </span>
      ) : state === "failed" ? (
        "복사하지 못했어요. 길게 눌러 복사해 주세요"
      ) : (
        label
      )}
    </Button>
  );
}

// ── 바닥 시트 ──────────────────────────────────────────────────

type SheetProps = {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  tone?: Tone;
};

/** 아래에서 올라오는 시트. 확인이 필요한 선택에 쓴다 */
export function Sheet({ isOpen, onClose, title, children, tone = "day" }: SheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = previous;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isNight = tone === "night";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="닫기"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/45 animate-fade"
      />
      <div
        className={cx(
          "relative w-full max-w-[30rem] rounded-t-[1.75rem] px-6 pt-3 pb-safe shadow-float animate-sheet",
          isNight ? "bg-night-raised text-night-ink" : "bg-paper text-ink",
        )}
      >
        <span
          className={cx("mx-auto mb-5 block h-1 w-10 rounded-full", isNight ? "bg-night-line" : "bg-line-strong")}
          aria-hidden="true"
        />
        <h2 className="mb-3 text-lead font-bold">{title}</h2>
        {children}
      </div>
    </div>
  );
}
