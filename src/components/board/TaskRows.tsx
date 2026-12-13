"use client";

/** 작업 보드의 줄: 내 작업 카드(큰 체크 버튼)와 팀 전체 작업의 한 줄 */
import { formatDate, formatDaysLeft } from "@/lib/format";
import type { TaskView } from "@/lib/view-types";
import { Avatar, CheckIcon, Chip, Spinner, cx } from "@/components/ui";

/** 기한순. 같은 날이면 이름순 */
export function byDue(a: TaskView, b: TaskView): number {
  return a.due.localeCompare(b.due) || a.title.localeCompare(b.title, "ko");
}

/** 기한 상태 칩. 경고색은 기한이 지난 미완료 작업에만 쓴다 */
export function DueChip({ task }: { task: TaskView }) {
  if (task.doneAt) return <Chip kind="leaf">완료</Chip>;
  if (task.overdue) return <Chip kind="warn">{task.overdueDays}일 지남</Chip>;
  return <Chip>{formatDaysLeft(task.daysLeft)}</Chip>;
}

type MyTaskCardProps = {
  task: TaskView;
  /** 이 작업의 요청이 진행 중인지 */
  isBusy: boolean;
  /** 다른 요청이 진행 중이라 잠시 누를 수 없는지 */
  isDisabled: boolean;
  onToggle: (task: TaskView) => void;
};

export function MyTaskCard({ task, isBusy, isDisabled, onToggle }: MyTaskCardProps) {
  const isDone = task.doneAt !== null;
  const checkStyle = isBusy
    ? "border-line-strong bg-paper text-ink-soft"
    : isDone
      ? "border-leaf bg-leaf text-paper"
      : "border-line-strong bg-paper text-transparent hover:border-leaf hover:text-leaf/45";

  return (
    <li
      className={cx(
        "flex items-start gap-4 rounded-card border bg-paper p-4 shadow-card transition-[opacity,border-color] duration-300",
        isDone ? "border-line opacity-65" : task.overdue ? "border-warn/45" : "border-line",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={isDone}
        aria-label={`${task.title} ${isDone ? "완료 취소" : "완료하기"}`}
        onClick={() => onToggle(task)}
        disabled={isDisabled}
        className={cx(
          "mt-0.5 inline-flex size-12 shrink-0 items-center justify-center rounded-full border-2",
          "transition-[background-color,border-color,color,transform] duration-200 ease-out active:scale-90",
          checkStyle,
        )}
      >
        {isBusy ? <Spinner size={18} /> : <CheckIcon size={22} />}
      </button>

      <div className="min-w-0 flex-1">
        <p className={cx("text-lead font-bold", isDone && "line-through decoration-ink-faint decoration-1")}>
          {task.title}
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-2 text-note text-ink-soft">
          <span className="tabular">{formatDate(task.due)}</span>
          <DueChip task={task} />
        </p>
        {task.reason && <p className="mt-2 text-note text-ink-faint text-pretty">{task.reason}</p>}
      </div>
    </li>
  );
}

type TeamTaskRowProps = {
  task: TaskView;
  avatarIndex: number;
};

export function TeamTaskRow({ task, avatarIndex }: TeamTaskRowProps) {
  const isDone = task.doneAt !== null;
  return (
    <li className="flex items-center gap-3 py-3.5">
      <Avatar name={task.ownerName} index={avatarIndex} size="sm" isDim={isDone} />
      <div className="min-w-0 flex-1">
        <p className={cx("text-body font-semibold leading-snug", isDone && "text-ink-faint line-through decoration-1")}>
          {task.title}
        </p>
        <p className={cx("mt-0.5 text-tiny tabular", task.overdue ? "font-semibold text-warn" : "text-ink-soft")}>
          {task.ownerName}
          {task.mine && " (나)"} · {formatDate(task.due)}
        </p>
      </div>
      <span className="shrink-0">
        <DueChip task={task} />
      </span>
    </li>
  );
}
