"use client";

import { useEffect, useRef, useState } from "react";
import { respondAgreement } from "@/lib/api-client";
import { agreementText } from "@/lib/share-text";
import type { AgreementView } from "@/lib/view-types";
import { AgreementPaper } from "@/components/agreement/AgreementPaper";
import type { StampMode } from "@/components/agreement/AgreementPaper";
import { JobProgress } from "@/components/agreement/JobProgress";
import { ReviseSheet } from "@/components/agreement/ReviseSheet";
import { useAction, useRoom } from "@/components/room/RoomShell";
import { Button, CopyButton, EmptyState, Heading, LinkButton, Notice, Screen } from "@/components/ui";

const STAMP_SEEN_PREFIX = "ht-stamp-";

/**
 * 확정 도장을 어떻게 보여 줄지 정한다.
 * 이 브라우저에서 확정본을 처음 보는 순간에만 쿵 찍히고, 그 뒤로는 가만히 찍혀 있다.
 */
function useStampMode(agreement: AgreementView | null): StampMode {
  const [mode, setMode] = useState<StampMode>("none");
  const decidedFor = useRef<string | null>(null);
  const agreementId = agreement?.id ?? null;
  const isConfirmed = agreement?.status === "confirmed";

  useEffect(() => {
    if (!agreementId || !isConfirmed) {
      decidedFor.current = null;
      setMode("none");
      return;
    }
    if (decidedFor.current === agreementId) return;
    decidedFor.current = agreementId;

    let hasSeen = false;
    try {
      const key = `${STAMP_SEEN_PREFIX}${agreementId}`;
      hasSeen = window.sessionStorage.getItem(key) === "1";
      window.sessionStorage.setItem(key, "1");
    } catch {
      // 저장소를 못 쓰는 브라우저에서는 매번 찍히는 모습을 보여 준다
    }
    setMode(hasSeen ? "still" : "animate");
  }, [agreementId, isConfirmed]);

  return mode;
}

type HeadingCopy = { title: string; description: string };

function headingCopy(agreement: AgreementView): HeadingCopy {
  if (agreement.status === "confirmed") {
    return {
      title: "합의안이 확정됐어요",
      description: "이제 이대로 진행해요",
    };
  }
  if (agreement.revision > 1) {
    return {
      title: "합의안을 고쳤어요",
      description: "바뀐 곳을 확인하고 다시 동의해 주세요",
    };
  }
  if (agreement.round > 1) {
    return {
      title: "새 합의안이 나왔어요",
      description: "모두 동의하면 이 합의안으로 바뀌어요",
    };
  }
  return {
    title: "합의안이 나왔어요",
    description: "읽어 보고 괜찮으면 동의해 주세요",
  };
}

export default function AgreementPage() {
  const { room, href, notify } = useRoom();
  const agree = useAction();
  const revise = useAction();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const agreement = room.agreement;
  const stamp = useStampMode(agreement);

  if (room.step === "generating") {
    return (
      <Screen backHref={href()} eyebrow={room.name}>
        <JobProgress />
      </Screen>
    );
  }

  if (!agreement) {
    return (
      <Screen backHref={href()} eyebrow={room.name}>
        <Heading title="합의안" />
        <EmptyState
          title="아직 합의안이 없어요"
          description="팀원 모두가 상황을 말하면 여기에 나와요"
        >
          <LinkButton href={href()} variant="secondary">
            방으로 가기
          </LinkButton>
        </EmptyState>
      </Screen>
    );
  }

  const copy = headingCopy(agreement);
  const total = agreement.approvals.length;
  const isDraft = agreement.status === "draft";
  const hasAgreed = agreement.myDecision === "agree";
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const handleAgree = async () => {
    const next = await agree.run(() => respondAgreement(room.code, "agree"));
    if (!next) return;
    notify(next.agreement?.status === "confirmed" ? "합의안이 확정됐어요" : "동의했어요");
  };

  const handleRevise = async (note: string) => {
    const next = await revise.run(() => respondAgreement(room.code, "revise", note));
    if (!next) return;
    setIsSheetOpen(false);
    notify("수정을 요청했어요");
  };

  const handleCloseSheet = () => {
    if (!revise.isPending) setIsSheetOpen(false);
  };

  const footer = !isDraft ? (
    <LinkButton href={href("board")}>할 일 보기</LinkButton>
  ) : hasAgreed ? (
    <>
      <CopyButton text={agreementText(origin, room.code, room.name)} label="단톡용 글 복사하기" />
      <Button variant="quiet" onClick={() => setIsSheetOpen(true)}>
        수정 요청하기
      </Button>
    </>
  ) : (
    <>
      <Button onClick={handleAgree} isLoading={agree.isPending}>
        동의하기
      </Button>
      <Button variant="secondary" onClick={() => setIsSheetOpen(true)} disabled={agree.isPending}>
        수정 요청하기
      </Button>
    </>
  );

  return (
    <Screen backHref={href()} eyebrow={room.name} footer={footer}>
      <Heading title={copy.title} description={copy.description} />

      <AgreementPaper agreement={agreement} roomName={room.name} members={room.members} stamp={stamp} />

      <div className="mt-6 flex flex-col gap-3">
        {agree.error && <Notice kind="error">{agree.error}</Notice>}

        {isDraft && hasAgreed && (
          <Notice>
            <p className="font-semibold">
              {total}명 중 {agreement.agreedCount}명 동의
            </p>
            <p className="mt-0.5 text-ink-soft">
              {room.mailEnabled
                ? "모두 동의하면 확정돼요. 단톡에도 한 번 알려 주세요"
                : "모두 동의하면 확정돼요. 아래 문구를 단톡에 붙여 알려 주세요"}
            </p>
          </Notice>
        )}

        {isDraft && !hasAgreed && (
          <p className="px-1 text-center text-tiny text-ink-faint">
            {total}명 중 {agreement.agreedCount}명 동의 · 수정 요청 내용은 AI만 봐요
          </p>
        )}
      </div>

      <ReviseSheet
        isOpen={isSheetOpen}
        isPending={revise.isPending}
        error={revise.error}
        onClose={handleCloseSheet}
        onSubmit={handleRevise}
      />
    </Screen>
  );
}
