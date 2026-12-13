"use client";

/**
 * 방 홈. 상태에 따라 내용이 바뀌는 한 화면이다.
 * 사용자는 메뉴를 찾지 않고, 항상 "지금 할 일 하나"를 큰 제목과 큰 버튼으로 본다.
 */
import type { ReactNode } from "react";
import { runAgreementJob } from "@/lib/api-client";
import { SERVICE_NAME } from "@/lib/config";
import { formatDate, formatDaysLeft } from "@/lib/format";
import { agreementText, inviteText, recheckText } from "@/lib/share-text";
import type { RoomView } from "@/lib/view-types";
import { Button, Chip, CopyButton, LinkButton, Notice, Screen } from "@/components/ui";
import { useAction, useRoom } from "@/components/room/RoomShell";
import { DemoHint, MyTasks, OverdueNotice, QuietLinks, TeamStrip, WorkingPaper } from "@/components/home/HomeParts";
import { planHome, teamHeadline } from "@/components/home/plan";
import type { ShareKind } from "@/components/home/plan";
import { useOrigin } from "@/components/home/useOrigin";

function shareTextOf(share: ShareKind, origin: string, room: RoomView): string {
  if (share === "agreement") return agreementText(origin, room.code, room.name);
  if (share === "recheck") return recheckText(origin, room.code, room.name);
  return inviteText(origin, room.code, room.name);
}

export default function RoomHomePage() {
  const { room, href } = useRoom();
  const { run, isPending, error } = useAction();
  const origin = useOrigin();
  const plan = planHome(room);
  const action = plan.action;

  const handleRetry = () => {
    void run(() => runAgreementJob(room.code));
  };

  let primary: ReactNode = null;
  if (action.kind === "link") primary = <LinkButton href={href(action.path)}>{action.label}</LinkButton>;
  if (action.kind === "copy") {
    primary = <CopyButton text={shareTextOf(action.share, origin, room)} label={action.label} variant="primary" />;
  }
  if (action.kind === "retry") {
    primary = (
      <Button onClick={handleRetry} isLoading={isPending}>
        {isPending ? "다시 만드는 중" : action.label}
      </Button>
    );
  }

  const isActive = room.step === "active";
  const primaryPath = action.kind === "link" ? action.path : null;

  return (
    <Screen eyebrow={SERVICE_NAME} footer={primary ?? undefined}>
      <header className="mb-6 flex flex-col gap-2">
        <p className="text-note font-semibold text-ink-soft">{room.name}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Chip kind="leaf">{plan.badge}</Chip>
          <span className="text-tiny text-ink-faint tabular">
            마감 {formatDate(room.deadline)} · {formatDaysLeft(room.daysLeft)}
          </span>
        </div>
      </header>

      <div className="flex flex-col gap-6">
        {plan.isWorking && <WorkingPaper />}

        <div key={plan.title} className="animate-rise" aria-live="polite">
          <h1 className="text-display font-extrabold text-balance">{plan.title}</h1>
          <p className="mt-3 text-body text-pretty text-ink-soft tabular">{plan.description}</p>
        </div>

        {error && <Notice kind="error">{error}</Notice>}
        <DemoHint room={room} />

        {isActive && room.overdueCount > 0 && (
          <OverdueNotice count={room.overdueCount} recheckHref={href("recheck")} ventHref={href("vent")} />
        )}

        {isActive && <MyTasks room={room} boardHref={href("board")} />}

        <section aria-label="팀 현황" className="rounded-card bg-paper px-4 pt-4 pb-5 shadow-card">
          <p className="mb-4 px-1 text-tiny font-semibold text-ink-faint tabular">{teamHeadline(room)}</p>
          <TeamStrip room={room} />
          {action.kind === "copy" && (
            <p className="mt-4 border-t border-line px-1 pt-3 text-tiny text-ink-faint">
              {room.mailEnabled
                ? "알림 메일도 보내요. 스팸함에 들어갈 수 있으니 단톡에도 올려 주세요."
                : "메일 알림이 꺼져 있어요. 단톡에 직접 올려 주세요."}
            </p>
          )}
        </section>

        <QuietLinks room={room} excludePath={primaryPath} href={href} />

        <div className="flex justify-center">
          <CopyButton text={`${origin}/r/${room.code}`} label="초대 링크 복사하기" variant="quiet" isInline />
        </div>
      </div>
    </Screen>
  );
}
