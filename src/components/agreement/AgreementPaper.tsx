"use client";

/**
 * 합의안 한 장. 이 서비스에서 유일하게 격식을 차리는 화면이다.
 * 종이 카드 위에 명조 제목, 조(條) 구분, 얇은 괘선, 맨 아래 서명란 순서로 놓인다.
 */
import type { ReactNode } from "react";
import { formatDate, formatDateLong, formatDateShort, formatDateTime, toKstDate } from "@/lib/format";
import type { AgreementView, ApprovalView, AssignmentView, MemberView } from "@/lib/view-types";
import { Avatar, Chip, cx } from "@/components/ui";

export type StampMode = "none" | "animate" | "still";

type AgreementPaperProps = {
  agreement: AgreementView;
  roomName: string;
  members: MemberView[];
  stamp: StampMode;
};

export function AgreementPaper({ agreement, roomName, members, stamp }: AgreementPaperProps) {
  const isRecheck = agreement.round > 1;
  const isConfirmed = agreement.status === "confirmed";
  const writtenOn = toKstDate(new Date(agreement.confirmedAt ?? agreement.createdAt));
  const assignments = [...agreement.assignments].sort((a, b) => a.due.localeCompare(b.due));
  const indexOf = (memberId: string): number => Math.max(0, members.findIndex((member) => member.id === memberId));

  return (
    <article className="relative rounded-paper bg-paper px-5 pb-8 pt-10 shadow-paper">
      <span className="pointer-events-none absolute inset-x-3 top-3 border-t-[3px] border-double border-ink/70" aria-hidden="true" />
      {stamp !== "none" && <ConfirmStamp date={writtenOn} isAnimated={stamp === "animate"} />}

      <header className="text-center">
        <h1
          className={cx(
            "font-serif font-black leading-tight",
            // "수정 합의안"은 글자가 많아, 오른쪽 위 확정 도장에 가려지지 않게 조금 작고 촘촘하게 쓴다
            isRecheck ? "text-[1.5rem] tracking-[0.1em] pl-[0.1em]" : "text-[1.75rem] tracking-[0.5em] pl-[0.5em]",
          )}
        >
          {isRecheck ? "새 합의안" : "합의안"}
        </h1>
        <p className="mt-3 text-note font-semibold text-balance">{roomName}</p>
        <p className="mt-0.5 text-tiny text-ink-faint tabular">
          {formatDateLong(writtenOn)}
          {agreement.revision > 1 && ` · ${agreement.revision}번째 안`}
          {isConfirmed ? " 확정" : " 초안"}
        </p>
      </header>

      {agreement.preamble && <p className="mt-7 text-body text-pretty">{agreement.preamble}</p>}

      {agreement.changes.length > 0 && (
        <section className="mt-6 rounded-chip border border-leaf-soft bg-leaf-wash px-4 py-3.5">
          <h2 className="text-note font-bold text-leaf-deep">바뀐 점</h2>
          <ul className="mt-2 space-y-1.5 text-note">
            {agreement.changes.map((change, index) => (
              <li key={`${index}-${change}`} className="flex gap-2">
                <span className="shrink-0 font-bold text-leaf" aria-hidden="true">
                  ·
                </span>
                <span>{change}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Clause number={1} title="담당과 기한">
        <ol className="divide-y divide-line">
          {assignments.map((assignment) => (
            <AssignmentRow key={assignment.workItemId} assignment={assignment} avatarIndex={indexOf(assignment.ownerId)} />
          ))}
        </ol>
      </Clause>

      <Clause number={2} title="팀 룰">
        <NumberedList items={agreement.rules} />
      </Clause>

      <Clause number={3} title="못 지킬 때">
        <NumberedList items={agreement.fallbacks} />
      </Clause>

      <section className="mt-10 border-t-[3px] border-double border-ink/70 pt-5">
        <p className="text-center text-note text-ink-soft">
          {isConfirmed ? "팀원 모두 동의했어요" : "모두 동의하면 확정돼요"}
        </p>
        <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-6">
          {agreement.approvals.map((approval) => (
            <SignatureCell key={approval.memberId} approval={approval} />
          ))}
        </ul>
      </section>
    </article>
  );
}

type ClauseProps = {
  number: number;
  title: string;
  children: ReactNode;
};

function Clause({ number, title, children }: ClauseProps) {
  return (
    <section className="mt-9">
      <h2 className="flex items-baseline gap-2.5 border-b border-ink/80 pb-2 font-serif">
        <span className="text-note font-semibold text-ink-soft">제{number}조</span>
        <span className="text-lead font-semibold">{title}</span>
      </h2>
      <div className="mt-1">{children}</div>
    </section>
  );
}

type AssignmentRowProps = {
  assignment: AssignmentView;
  avatarIndex: number;
};

function AssignmentRow({ assignment, avatarIndex }: AssignmentRowProps) {
  return (
    <li className={cx("py-3.5", assignment.mine && "-mx-2.5 rounded-chip bg-leaf-wash px-2.5")}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body font-bold">{assignment.title}</p>
        <p className="shrink-0 text-note font-medium text-ink-soft tabular">{formatDate(assignment.due)}</p>
      </div>
      <div className="mt-1.5 flex items-center gap-2 text-note">
        <Avatar name={assignment.ownerName} index={avatarIndex} size="sm" />
        <span className="font-semibold">{assignment.ownerName}</span>
        {assignment.mine && <Chip kind="leaf">내 할 일</Chip>}
      </div>
      <p className="mt-2 text-note text-ink-soft text-pretty">{assignment.reason}</p>
    </li>
  );
}

function NumberedList({ items }: { items: string[] }) {
  if (items.length === 0) {
    return <p className="py-3 text-note text-ink-faint">정한 내용이 없어요</p>;
  }
  return (
    <ol className="space-y-3 pt-3">
      {items.map((item, index) => (
        <li key={`${index}-${item}`} className="flex gap-3">
          <span className="w-5 shrink-0 font-serif font-semibold text-leaf-deep tabular">{index + 1}.</span>
          <span className="text-pretty">{item}</span>
        </li>
      ))}
    </ol>
  );
}

function SignatureCell({ approval }: { approval: ApprovalView }) {
  const hasAgreed = approval.decision === "agree";
  const caption = hasAgreed
    ? `${approval.at ? formatDateTime(approval.at) : ""} 동의`.trim()
    : approval.decision === "revise"
      ? "수정 요청"
      : "아직";

  return (
    <li>
      <div className="flex h-12 items-end justify-between border-b border-ink/60 pb-1.5">
        <span className="font-serif text-lead font-semibold">{approval.name}</span>
        {hasAgreed ? (
          <span
            className="inline-flex size-9 -rotate-6 animate-fade items-center justify-center rounded-full border-2 border-leaf font-serif text-tiny font-black leading-none text-leaf mix-blend-multiply"
            aria-hidden="true"
          >
            {approval.name.slice(-2)}
          </span>
        ) : (
          <span className="pb-0.5 font-serif text-note text-ink-faint" aria-hidden="true">
            (인)
          </span>
        )}
      </div>
      <p className={cx("mt-1.5 text-tiny", hasAgreed ? "font-medium text-leaf-deep" : "text-ink-faint")}>{caption}</p>
    </li>
  );
}

type ConfirmStampProps = {
  date: string;
  /** 확정되는 순간에는 쿵 찍히고, 다시 볼 때는 가만히 찍혀 있다 */
  isAnimated: boolean;
};

function ConfirmStamp({ date, isAnimated }: ConfirmStampProps) {
  return (
    <div
      className={cx("pointer-events-none absolute right-3 top-7 z-10", isAnimated ? "animate-stamp" : "-rotate-[11deg]")}
      role="img"
      aria-label="확정 도장"
    >
      <div className="flex size-[5.5rem] items-center justify-center rounded-full border-[3px] border-leaf text-leaf opacity-90 mix-blend-multiply">
        <div className="flex size-[4.6rem] flex-col items-center justify-center rounded-full border border-leaf">
          <span className="font-serif text-[1.5rem] font-black leading-none">확정</span>
          <span className="mt-1.5 text-[0.6875rem] font-semibold leading-none tabular">{formatDateShort(date)}</span>
        </div>
      </div>
    </div>
  );
}
