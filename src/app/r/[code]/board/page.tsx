"use client";

import { useState } from "react";
import { setTaskDone } from "@/lib/api-client";
import { formatDate, formatDaysLeft } from "@/lib/format";
import type { TaskView } from "@/lib/view-types";
import { MyTaskCard, TeamTaskRow, byDue } from "@/components/board/TaskRows";
import { useAction, useRoom } from "@/components/room/RoomShell";
import { Card, EmptyState, Heading, LinkButton, Notice, Screen } from "@/components/ui";

/** 내 할 일: 남은 것 먼저, 그 안에서는 기한순 */
function byMine(a: TaskView, b: TaskView): number {
  const doneOrder = Number(a.doneAt !== null) - Number(b.doneAt !== null);
  return doneOrder || byDue(a, b);
}

export default function BoardPage() {
  const { room, href, notify } = useRoom();
  const { run, isPending, error } = useAction();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (room.tasks.length === 0) {
    return (
      <Screen backHref={href()} eyebrow={room.name}>
        <Heading title="할 일" />
        <EmptyState title="아직 할 일이 없어요" description="합의안이 확정되면 여기에 올라와요">
          <LinkButton href={href()} variant="secondary">
            방으로 가기
          </LinkButton>
        </EmptyState>
      </Screen>
    );
  }

  const total = room.tasks.length;
  const doneCount = room.tasks.filter((task) => task.doneAt !== null).length;
  const myTasks = room.tasks.filter((task) => task.mine).sort(byMine);
  const allTasks = [...room.tasks].sort(byDue);
  const isRechecking = room.status === "rechecking";
  const indexOf = (memberId: string): number => Math.max(0, room.members.findIndex((member) => member.id === memberId));

  const handleToggle = async (task: TaskView) => {
    const willBeDone = task.doneAt === null;
    setBusyId(task.id);
    const next = await run(() => setTaskDone(room.code, task.id, willBeDone));
    setBusyId(null);
    if (next) notify(willBeDone ? "완료했어요" : "완료를 취소했어요");
  };

  return (
    <Screen backHref={href()} eyebrow={room.name}>
      <header className="mb-6">
        <p className="text-note font-medium text-ink-soft tabular">
          마감 {formatDate(room.deadline)} · {formatDaysLeft(room.daysLeft)}
        </p>
        <h1 className="mt-1 text-display font-bold tabular">
          {total}개 중 <span className="text-leaf">{doneCount}개</span> 완료
        </h1>
        <div
          className="mt-4 h-2 overflow-hidden rounded-full bg-cream-deep"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={doneCount}
          aria-label="완료한 할 일"
        >
          <div
            className="h-full origin-left rounded-full bg-leaf transition-transform duration-700 ease-out"
            style={{ transform: `scaleX(${doneCount / total})` }}
          />
        </div>

        <nav className="mt-5 flex gap-2" aria-label="바로 가기">
          <LinkButton href={href("agreement")} variant="secondary" className="h-11! flex-1 text-note!">
            합의안 보기
          </LinkButton>
          <LinkButton href={href("news")} variant="secondary" className="h-11! flex-1 text-note!">
            팀 소식 보기
          </LinkButton>
        </nav>
      </header>

      {isRechecking ? (
        <section className="mb-7 rounded-card border border-leaf-soft bg-leaf-wash px-5 py-4">
          <p className="text-body font-bold">계획을 다시 짜는 중이에요</p>
          <p className="mt-1 text-note text-ink-soft">새 합의안이 확정되면 담당과 기한이 바뀌어요</p>
          <div className="mt-4">
            <LinkButton href={href("recheck")} variant="secondary">
              진행 상황 보기
            </LinkButton>
          </div>
        </section>
      ) : (
        room.overdueCount > 0 && (
          <section className="mb-7 rounded-card border border-warn/30 bg-warn-soft px-5 py-4">
            <p className="text-body font-bold text-warn">기한 지난 할 일 {room.overdueCount}개</p>
            <p className="mt-1 text-note text-ink">일정이 틀어졌다면 계획을 다시 짜 보세요</p>
            <div className="mt-4 flex gap-2">
              <LinkButton href={href("recheck")} variant="secondary" className="h-12! flex-1 text-note!">
                계획 다시 짜기
              </LinkButton>
              <LinkButton href={href("vent")} variant="secondary" className="h-12! flex-1 text-note!">
                마음 전하기
              </LinkButton>
            </div>
          </section>
        )
      )}

      {error && (
        <div className="mb-5">
          <Notice kind="error">{error}</Notice>
        </div>
      )}

      <section aria-labelledby="my-tasks">
        <h2 id="my-tasks" className="mb-3 text-lead font-bold">
          내 할 일
        </h2>
        {myTasks.length === 0 ? (
          <p className="rounded-card border border-dashed border-line-strong px-5 py-6 text-note text-ink-soft">
            이번에는 맡은 일이 없어요
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {myTasks.map((task) => (
              <MyTaskCard
                key={task.id}
                task={task}
                isBusy={busyId === task.id}
                isDisabled={isPending}
                onToggle={handleToggle}
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="team-tasks" className="mt-10">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="team-tasks" className="text-lead font-bold">
            팀 전체
          </h2>
          <p className="text-tiny text-ink-faint">완료는 담당자가 직접 눌러요</p>
        </div>
        <Card className="py-1.5">
          <ul className="divide-y divide-line">
            {allTasks.map((task) => (
              <TeamTaskRow key={task.id} task={task} avatarIndex={indexOf(task.ownerId)} />
            ))}
          </ul>
        </Card>
      </section>
    </Screen>
  );
}
