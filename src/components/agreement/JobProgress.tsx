"use client";

/**
 * 합의안을 만들거나 고치는 동안 보여 주는 진행 화면.
 * 실패했으면 이유와 "다시 시도하기"를 보여 준다. 합의안·재점검 화면이 함께 쓴다.
 */
import { respondAgreement, runAgreementJob } from "@/lib/api-client";
import type { JobKind, RoomView } from "@/lib/view-types";
import { Button, Notice } from "@/components/ui";
import { useAction, useRoom } from "@/components/room/RoomShell";

type Copy = { title: string; description: string };

const COPY: Record<JobKind, Copy> = {
  agreement: {
    title: "합의안을 쓰고 있어요",
    description: "각자 되는 시간과 하고 싶은 일을 맞추고 있어요",
  },
  revision: {
    title: "합의안을 고치고 있어요",
    description: "요청한 곳만 고쳐요",
  },
  recheck: {
    title: "계획을 다시 짜고 있어요",
    description: "끝난 일은 그대로 두고 담당과 기한을 새로 짜요",
  },
};

const LINE_WIDTHS = ["72%", "100%", "88%", "100%", "64%", "92%", "48%"] as const;

/** 작업이 아직 잡히지 않은 짧은 순간에도 맞는 문구를 고른다 */
function inferKind(room: RoomView): JobKind {
  if (room.job) return room.job.kind;
  if (room.agreement?.status === "draft") return "revision";
  return room.round > 1 ? "recheck" : "agreement";
}

export function JobProgress() {
  const { room } = useRoom();
  const { run, isPending, error } = useAction();
  const copy = COPY[inferKind(room)];
  const hasFailed = room.job?.status === "failed" && !isPending;

  /** 내 수정 요청을 반영하다 실패한 경우에만: 요청을 거두고 지금 초안에 동의할 수 있다 */
  const canWithdraw = room.agreement?.status === "draft" && room.agreement.myDecision === "revise";

  const handleRetry = () => {
    void run(() => runAgreementJob(room.code));
  };

  const handleWithdraw = () => {
    void run(() => respondAgreement(room.code, "agree"));
  };

  if (hasFailed) {
    return (
      <div className="flex flex-col gap-5 pt-10">
        <div>
          <h1 className="text-title font-bold">합의안을 만들지 못했어요</h1>
          <p className="mt-2.5 text-body text-ink-soft">
            말한 내용은 그대로 있어요. 다시 시도해 주세요.
          </p>
        </div>
        <Notice kind="error">{error ?? room.job?.error ?? "잠시 뒤에 다시 시도해 주세요."}</Notice>
        <Button onClick={handleRetry} isLoading={isPending}>
          다시 시도하기
        </Button>
        {canWithdraw && (
          <Button variant="secondary" onClick={handleWithdraw} disabled={isPending}>
            수정 요청 취소하고 동의하기
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center pt-12 text-center" role="status" aria-live="polite">
      <div className="relative h-48 w-36" aria-hidden="true">
        <span className="absolute inset-0 translate-x-2.5 translate-y-2 rotate-[4deg] rounded-paper bg-cream-deep" />
        <span className="absolute inset-0 -translate-x-1.5 translate-y-1 -rotate-[3deg] rounded-paper bg-line" />
        <div className="absolute inset-0 flex flex-col gap-3 rounded-paper bg-paper px-5 py-6 shadow-paper">
          {LINE_WIDTHS.map((width, index) => (
            <span
              key={index}
              className="h-1.5 origin-left animate-breathe rounded-full bg-line-strong"
              style={{ width, animationDelay: `${index * 0.22}s` }}
            />
          ))}
        </div>
      </div>

      <h1 className="mt-10 text-title font-bold text-balance">{copy.title}</h1>
      <p className="mt-2.5 max-w-[19rem] text-body text-ink-soft text-pretty">{copy.description}</p>
      <p className="mt-6 text-tiny text-ink-faint">30초쯤 걸려요. 화면을 닫아도 계속 만들어져요</p>
    </div>
  );
}
