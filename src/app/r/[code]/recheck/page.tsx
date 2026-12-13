"use client";

import { useState } from "react";
import { openRecheck } from "@/lib/api-client";
import { recheckText } from "@/lib/share-text";
import type { RoomView } from "@/lib/view-types";
import { JobProgress } from "@/components/agreement/JobProgress";
import { ProgressSummary, RecheckSteps, TalkRoster } from "@/components/recheck/RecheckParts";
import { useAction, useRoom } from "@/components/room/RoomShell";
import { Button, CopyButton, EmptyState, Heading, LinkButton, Notice, Screen, Sheet } from "@/components/ui";

export default function RecheckPage() {
  const { room } = useRoom();

  if (room.status === "active") return <OpenRecheck room={room} />;
  if (room.status === "rechecking") return <RecheckInProgress room={room} />;
  return <NotYet room={room} />;
}

type ViewProps = {
  room: RoomView;
};

/** 첫 합의안이 확정되기 전 */
function NotYet({ room }: ViewProps) {
  const { href } = useRoom();
  return (
    <Screen backHref={href()} eyebrow={room.name}>
      <Heading title="계획 다시 짜기" />
      <EmptyState
        title="합의안이 확정된 뒤에 할 수 있어요"
        description="기한을 넘긴 일이 생기거나 사정이 바뀌었을 때 써요"
      >
        <LinkButton href={href()} variant="secondary">
          방으로 가기
        </LinkButton>
      </EmptyState>
    </Screen>
  );
}

/** 진행 중: 재점검이 무엇인지 설명하고 열 수 있게 한다 */
function OpenRecheck({ room }: ViewProps) {
  const { href, notify } = useRoom();
  const { run, isPending, error } = useAction();
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const handleOpen = async () => {
    const next = await run(() => openRecheck(room.code));
    if (!next) return;
    setIsSheetOpen(false);
    notify("팀원 모두에게 알렸어요");
  };

  const handleClose = () => {
    if (!isPending) setIsSheetOpen(false);
  };

  return (
    <Screen
      backHref={href()}
      eyebrow={room.name}
      footer={<Button onClick={() => setIsSheetOpen(true)}>계획 다시 짜기</Button>}
    >
      <Heading
        title="계획을 다시 짤까요?"
        description="일정이 틀어졌다면 팀원 누구나 시작할 수 있어요"
      />

      <ProgressSummary tasks={room.tasks} />

      <section className="mt-9" aria-labelledby="recheck-steps">
        <h2 id="recheck-steps" className="mb-5 text-lead font-bold">
          이렇게 진행돼요
        </h2>
        <RecheckSteps current={-1} />
      </section>

      <Sheet isOpen={isSheetOpen} onClose={handleClose} title="계획을 다시 짤까요?">
        <p className="text-body text-pretty">
          팀원 모두에게 알림이 가요. 각자 지금 상황을 말하면 AI가 담당과 기한을 새로 짜요.
        </p>
        <p className="mt-2 text-note text-ink-soft">
          새 합의안이 확정될 때까지 이어져요. 그동안에도 할 일은 그대로 체크할 수 있어요.
        </p>
        {error && (
          <div className="mt-4">
            <Notice kind="error">{error}</Notice>
          </div>
        )}
        <div className="mt-6 flex flex-col gap-2">
          <Button onClick={handleOpen} isLoading={isPending}>
            다시 짜기
          </Button>
          <Button variant="quiet" onClick={handleClose} disabled={isPending}>
            취소
          </Button>
        </div>
      </Sheet>
    </Screen>
  );
}

/** 재점검 라운드가 열려 있을 때: 지금 걸음과 내가 할 일 하나 */
function RecheckInProgress({ room }: ViewProps) {
  const { href } = useRoom();
  const total = room.members.length;
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  if (room.step === "generating") {
    return (
      <Screen backHref={href()} eyebrow={room.name}>
        <JobProgress />
      </Screen>
    );
  }

  const isReview = room.step === "review";
  const isWaiting = room.step === "talk" && room.me.talkDone;

  const footer = isReview ? (
    <LinkButton href={href("agreement")}>새 합의안 보기</LinkButton>
  ) : isWaiting ? (
    <CopyButton text={recheckText(origin, room.code, room.name)} label="단톡용 글 복사하기" />
  ) : (
    <LinkButton href={href("talk")}>내 상황 말하기</LinkButton>
  );

  const heading = isReview
    ? {
        title: "새 합의안이 나왔어요",
        description: "모두 동의하면 이 합의안으로 바뀌어요",
      }
    : isWaiting
      ? {
          title: "다 말했어요",
          description: "나머지 팀원이 마치면 AI가 새 합의안을 만들어요",
        }
      : {
          title: "계획을 다시 짜고 있어요",
          description: "지금 상황을 AI에게 짧게 말해 주세요. 나와 AI만 봐요",
        };

  return (
    <Screen backHref={href()} eyebrow={room.name} footer={footer}>
      <Heading title={heading.title} description={heading.description} />

      <section aria-labelledby="recheck-roster">
        <h2 id="recheck-roster" className="mb-4 text-lead font-bold tabular">
          {total}명 중 {room.talkDoneCount}명 완료
        </h2>
        <TalkRoster members={room.members} />
      </section>

      {isWaiting && (
        <div className="mt-7">
          <Notice>
            {room.mailEnabled
              ? "메일로 알렸어요. 단톡에도 한 번 알려 주세요"
              : "아래 문구를 단톡에 붙여 알려 주세요"}
          </Notice>
        </div>
      )}

      <section className="mt-9" aria-labelledby="recheck-progress">
        <h2 id="recheck-progress" className="mb-3 text-lead font-bold">
          지금까지
        </h2>
        <ProgressSummary tasks={room.tasks} />
      </section>

      <section className="mt-9" aria-labelledby="recheck-flow">
        <h2 id="recheck-flow" className="mb-5 text-lead font-bold">
          이렇게 진행돼요
        </h2>
        <RecheckSteps current={isReview ? 2 : 1} />
      </section>
    </Screen>
  );
}
