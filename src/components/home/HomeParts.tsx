"use client";

/** 방 홈을 이루는 조각들: 팀원 줄, 만드는 중 그림, 내 할 일, 다른 화면 목록, 데모 안내 */
import Link from "next/link";
import { formatDate, formatDaysLeft, josa } from "@/lib/format";
import type { RoomView, TaskView } from "@/lib/view-types";
import { Avatar, Chip, Notice } from "@/components/ui";
import { memberStatus } from "./plan";

type RoomProps = {
  room: RoomView;
};

function Chevron() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-ink-faint transition-transform duration-200 group-hover:translate-x-0.5"
    >
      <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 팀원 아바타와 지금 상태 */
export function TeamStrip({ room }: RoomProps) {
  return (
    <ul className="flex gap-1" aria-label="팀원 상태">
      {room.members.map((member, index) => {
        const status = memberStatus(room, member.id);
        return (
          <li key={member.id} className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
            <Avatar name={member.name} index={index} isDone={status.isDone} isDim={status.isDim} />
            <span className="w-full truncate text-tiny font-semibold">
              {member.name}
              {member.isMe && <span className="font-medium text-ink-faint"> (나)</span>}
            </span>
            <span className="text-[0.6875rem] leading-none text-ink-faint tabular">{status.label}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** 합의안을 만드는 동안 보이는 그림: 글줄이 숨 쉬듯 채워지는 종이 한 장 */
export function WorkingPaper() {
  const lines = [72, 100, 88, 94, 60, 82, 46];
  return (
    <div className="flex justify-center py-4" aria-hidden="true">
      <div className="w-48 rotate-[-1.5deg] rounded-paper bg-paper px-6 pt-5 pb-7 shadow-paper">
        <p className="mb-4 border-b border-ink/70 pb-2 font-serif text-note font-semibold text-ink-soft">합의안</p>
        {lines.map((width, index) => (
          <span
            key={index}
            className="mb-2.5 block h-1.5 animate-breathe rounded-full bg-line-strong last:mb-0"
            style={{ width: `${width}%`, animationDelay: `${index * 0.2}s` }}
          />
        ))}
      </div>
    </div>
  );
}

function taskChip(task: TaskView) {
  if (task.doneAt !== null) return <Chip kind="leaf">완료</Chip>;
  if (task.overdue) return <Chip kind="warn">{task.overdueDays}일 지남</Chip>;
  return <Chip>{formatDaysLeft(task.daysLeft)}</Chip>;
}

type MyTasksProps = {
  room: RoomView;
  boardHref: string;
};

/** 진행 중일 때 보이는 내 할 일. 체크는 할 일 화면에서 한다 */
export function MyTasks({ room, boardHref }: MyTasksProps) {
  const mine = room.tasks.filter((task) => task.mine);
  if (mine.length === 0) {
    return <p className="rounded-card bg-cream-deep px-5 py-4 text-note text-ink-soft">이번에는 내가 맡은 일이 없어요</p>;
  }
  return (
    <section aria-label="내 할 일" className="rounded-card bg-paper shadow-card">
      <p className="px-5 pt-4 text-tiny font-semibold text-ink-faint">내 할 일</p>
      <ul>
        {mine.map((task) => (
          <li key={task.id} className="border-b border-line last:border-b-0">
            <Link href={boardHref} className="flex min-h-16 items-center gap-3 px-5 py-3 transition-colors hover:bg-cream/60">
              <span className="min-w-0 flex-1">
                <span
                  className={
                    task.doneAt !== null
                      ? "block truncate text-body text-ink-faint line-through"
                      : "block truncate text-body font-semibold"
                  }
                >
                  {task.title}
                </span>
                <span className="text-tiny text-ink-faint tabular">{formatDate(task.due)}까지</span>
              </span>
              {taskChip(task)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

type OverdueProps = {
  count: number;
  recheckHref: string;
  ventHref: string;
};

const OVERDUE_LINK =
  "flex h-12 items-center justify-center rounded-control bg-paper text-note font-semibold transition-colors hover:bg-white";

/** 기한이 지난 할 일이 있을 때만 보인다. 경고색은 여기에만 쓴다 */
export function OverdueNotice({ count, recheckHref, ventHref }: OverdueProps) {
  return (
    <section role="status" className="rounded-card bg-warn-soft p-5">
      <p className="text-body font-bold text-warn tabular">기한 지난 할 일 {count}개</p>
      <p className="mt-1 text-tiny text-ink-soft">일정을 다시 맞추거나, 하고 싶은 말을 AI와 다듬어 전할 수 있어요</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <Link href={recheckHref} className={OVERDUE_LINK}>
          계획 다시 짜기
        </Link>
        <Link href={ventHref} className={OVERDUE_LINK}>
          마음 전하기
        </Link>
      </div>
    </section>
  );
}

type RoomLink = {
  path: string;
  label: string;
  hint: string;
};

function roomLinksOf(room: RoomView): RoomLink[] {
  const hasConfirmed = room.tasks.length > 0;
  const links: RoomLink[] = [];
  if (hasConfirmed) {
    links.push({ path: "board", label: "할 일", hint: "완료 체크와 기한" });
    links.push({ path: "vent", label: "솔직한 마음 전하기", hint: "화난 말도 AI가 다듬어 줘요" });
    links.push({ path: "recheck", label: "계획 다시 짜기", hint: "일정이 틀어졌을 때" });
  }
  if (hasConfirmed || room.messages.length > 0) {
    links.push({
      path: "news",
      label: "팀 소식",
      hint: room.messages.length > 0 ? `소식 ${room.messages.length}개` : "팀에 전한 요청과 제안",
    });
  }
  if (room.agreement !== null) {
    links.push({
      path: "agreement",
      label: "합의안",
      hint: room.agreement.status === "confirmed" ? "확정된 역할·기한·팀 룰" : "확인 중인 초안",
    });
  }
  if (room.talk !== null) links.push({ path: "talk", label: "내가 말한 내용", hint: "나와 AI만 봐요" });
  return links;
}

type QuietLinksProps = {
  room: RoomView;
  /** 큰 버튼이 이미 가리키는 곳은 뺀다 */
  excludePath: string | null;
  href: (path?: string) => string;
};

/** 큰 버튼 아래의 다른 화면 목록. 지금 쓸 수 있는 것만 나온다 */
export function QuietLinks({ room, excludePath, href }: QuietLinksProps) {
  const links = roomLinksOf(room).filter((link) => link.path !== excludePath);
  if (links.length === 0) return null;
  return (
    <nav aria-label="방 안의 다른 화면">
      <ul className="border-t border-line">
        {links.map((link) => (
          <li key={link.path} className="border-b border-line">
            <Link
              href={href(link.path)}
              className="group flex min-h-16 items-center gap-3 py-3 transition-colors hover:text-leaf-deep"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">{link.label}</span>
                <span className="block truncate text-tiny text-ink-faint tabular">{link.hint}</span>
              </span>
              <Chevron />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** 데모 방에서만: 지금 누구의 화면을 보고 있는지 알려 준다 */
export function DemoHint({ room }: RoomProps) {
  if (!room.demo) return null;
  const name = room.me.name;

  if (room.demo.viewingAsOther) {
    return <Notice>지금은 {name}의 화면이에요. 이 사람이 쓴 글만 보이고, 다른 팀원의 글은 나오지 않아요.</Notice>;
  }
  if (room.step !== "talk" || room.me.talkDone) return null;

  const others = room.members.length - 1;
  return (
    <Notice>
      데모에서 나는 {name}
      {josa(name, "이에요", "예요")}. 나머지 {others}명은 이미 끝냈어요. 아래 데모용 버튼으로 다른 팀원의 화면도 볼 수
      있어요.
    </Notice>
  );
}
