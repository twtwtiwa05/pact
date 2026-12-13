"use client";

/** 재점검 화면의 조각: 진행 상황 요약, 세 걸음 설명, 누가 이야기를 마쳤는지 */
import type { MemberView, TaskView } from "@/lib/view-types";
import { Avatar, cx } from "@/components/ui";

type ProgressSummaryProps = {
  tasks: TaskView[];
};

/** 완료 기록에서 뽑은 숫자 세 개. 경고색은 기한이 지난 작업이 있을 때만 쓴다 */
export function ProgressSummary({ tasks }: ProgressSummaryProps) {
  const doneCount = tasks.filter((task) => task.doneAt !== null).length;
  const overdueCount = tasks.filter((task) => task.overdue).length;
  const remainingCount = tasks.length - doneCount - overdueCount;

  return (
    <dl className="grid grid-cols-3 divide-x divide-line rounded-card border border-line bg-paper py-4 shadow-card">
      <Stat label="끝낸 일" value={doneCount} />
      <Stat label="진행 중" value={remainingCount} />
      <Stat label="기한 지남" value={overdueCount} isWarn={overdueCount > 0} />
    </dl>
  );
}

type StatProps = {
  label: string;
  value: number;
  isWarn?: boolean;
};

function Stat({ label, value, isWarn = false }: StatProps) {
  return (
    <div className="flex flex-col-reverse items-center gap-0.5 px-2">
      <dt className="text-tiny text-ink-soft">{label}</dt>
      <dd className={cx("text-title font-bold tabular", isWarn && "text-warn")}>
        {value}
        <span className="ml-0.5 text-note font-semibold">개</span>
      </dd>
    </div>
  );
}

const STEPS = [
  {
    title: "팀원 모두에게 알림이 가요",
    detail: "누구 한 사람을 지목하지 않아요",
  },
  {
    title: "각자 AI에게 지금 상황을 말해요",
    detail: "두세 번 주고받으면 끝나요. 나와 AI만 봐요",
  },
  {
    title: "AI가 담당과 기한을 새로 짜요",
    detail: "끝난 일은 그대로 둬요. 모두 동의하면 새 합의안으로 바뀌어요",
  },
] as const;

type RecheckStepsProps = {
  /** 지금 진행 중인 걸음(0부터). 아직 열지 않았으면 -1 */
  current: number;
};

export function RecheckSteps({ current }: RecheckStepsProps) {
  return (
    <ol className="flex flex-col">
      {STEPS.map((step, index) => {
        const isPast = index < current;
        const isNow = index === current;
        return (
          <li key={step.title} className="relative flex gap-4 pb-6 last:pb-0">
            {index < STEPS.length - 1 && (
              <span
                className={cx("absolute left-[0.9375rem] top-8 h-[calc(100%-2rem)] w-px", isPast ? "bg-leaf" : "bg-line-strong")}
                aria-hidden="true"
              />
            )}
            <span
              className={cx(
                "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-note font-bold tabular transition-colors duration-300",
                isPast || isNow ? "bg-leaf text-paper" : "border border-line-strong bg-paper text-ink-soft",
              )}
              aria-hidden="true"
            >
              {index + 1}
            </span>
            <div className={cx("pt-0.5", current >= 0 && !isNow && !isPast && "opacity-55")}>
              <p className="text-body font-bold">
                {step.title}
                {isNow && <span className="ml-2 text-tiny font-semibold text-leaf">지금</span>}
              </p>
              <p className="mt-1 text-note text-ink-soft text-pretty">{step.detail}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

type TalkRosterProps = {
  members: MemberView[];
};

/** 이번 재점검에서 누가 이야기를 마쳤는지. 무슨 말을 했는지는 보이지 않는다 */
export function TalkRoster({ members }: TalkRosterProps) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-4">
      {members.map((member, index) => (
        <li key={member.id} className="flex w-14 flex-col items-center gap-1.5">
          <Avatar name={member.name} index={index} size="lg" isDone={member.talkDone} isDim={!member.talkDone} />
          <span className="w-full truncate text-center text-tiny font-semibold">
            {member.name}
            {member.isMe && " (나)"}
          </span>
          <span className={cx("text-[0.6875rem]", member.talkDone ? "font-semibold text-leaf-deep" : "text-ink-faint")}>
            {member.talkDone ? "완료" : "아직"}
          </span>
        </li>
      ))}
    </ul>
  );
}
