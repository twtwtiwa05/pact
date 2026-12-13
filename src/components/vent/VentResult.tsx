"use client";

/**
 * 마음 전하기의 결과 화면. AI가 세 단계로 답한다:
 * 감정을 먼저 받아 주고 → 합의안과 완료 기록으로 상황을 정리하고 → 팀에 전할 말로 다듬는다.
 * 그다음 본인이 네 가지 중 하나를 고른다. 누르기 전에는 다듬은 문장도 나가지 않는다.
 *
 * 네 선택지의 차이:
 *  - 팀에 보내기: 다듬은 문장만 팀 소식에 올린다
 *  - 약속 다시 알리기: 합의안에 이미 있는 약속을 팀 소식에 다시 올린다. 계획은 바뀌지 않는다
 *  - 계획 다시 짜기: 전원이 지금 상황을 말하고 AI가 담당과 기한을 새로 짠다. 합의안이 바뀐다
 *  - 보내지 않고 끝내기: 아무 데도 나가지 않는다
 */
import { useState } from "react";
import type { VentChoice, VentView } from "@/lib/view-types";
import { Button, Notice, Sheet } from "@/components/ui";
import { ChoiceRow, NightQuote, SectionLabel } from "./VentParts";

type ConfirmChoice = Exclude<VentChoice, "keep">;

const CONFIRM_COPY: Record<ConfirmChoice, { title: string; action: string }> = {
  send: { title: "팀에 보낼까요?", action: "보내기" },
  rule: { title: "약속을 다시 알릴까요?", action: "알리기" },
  recheck: { title: "계획을 다시 짤까요?", action: "다시 짜기" },
};

const NAME_NOTE = "내가 쓴 글은 안 나가요. 이름은 안 붙지만, 팀이 작아서 누가 보냈는지 짐작할 수는 있어요.";

type VentResultProps = {
  vent: VentView;
  /** 확정된 합의안으로 진행 중일 때만 계획을 다시 짤 수 있다 */
  canRecheck: boolean;
  isPending: boolean;
  error: string | null;
  onChoose: (choice: VentChoice) => void;
};

export function VentResult({ vent, canRecheck, isPending, error, onChoose }: VentResultProps) {
  const [confirming, setConfirming] = useState<ConfirmChoice | null>(null);
  const [picked, setPicked] = useState<VentChoice | null>(null);

  const handlePick = (choice: VentChoice) => {
    setPicked(choice);
    onChoose(choice);
  };

  const handleClose = () => {
    if (!isPending) setConfirming(null);
  };

  return (
    <div className="flex flex-col gap-9">
      <section className="animate-rise">
        <p className="mb-2 text-tiny font-medium text-night-soft">내가 쓴 글</p>
        <NightQuote isFaint>
          <span className="line-clamp-4">{vent.raw}</span>
        </NightQuote>
      </section>

      <section className="animate-rise" style={{ animationDelay: "0.08s" }}>
        <p className="text-title font-bold text-night-ink text-pretty">{vent.empathy}</p>
      </section>

      {vent.facts.length > 0 && (
        <section className="animate-rise" style={{ animationDelay: "0.18s" }}>
          <SectionLabel hint="합의안과 완료 기록 기준이에요">지금 상황</SectionLabel>
          <ul className="flex flex-col gap-2.5">
            {vent.facts.map((fact, index) => (
              <li key={`${index}-${fact}`} className="flex gap-3 text-body text-night-ink">
                <span className="mt-[0.7rem] size-1.5 shrink-0 rounded-full bg-night-leaf" aria-hidden="true" />
                <span className="text-pretty">{fact}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="animate-rise" style={{ animationDelay: "0.28s" }}>
        <SectionLabel hint="보내기 전에는 아무에게도 안 가요">이렇게 전하면 어때요</SectionLabel>
        <NightQuote isStrong>{vent.translated}</NightQuote>
      </section>

      <section className="animate-rise" style={{ animationDelay: "0.38s" }}>
        <SectionLabel>어떻게 할까요</SectionLabel>
        <div className="flex flex-col gap-2.5">
          <ChoiceRow
            title="팀에 보내기"
            description="다듬은 문장만 팀 소식에 올라가요"
            onClick={() => setConfirming("send")}
            isDisabled={isPending}
          />
          {vent.ruleClause && (
            <ChoiceRow
              title="약속 다시 알리기"
              description="합의안에 있는 약속을 팀에 다시 알려요. 계획은 그대로예요"
              onClick={() => setConfirming("rule")}
              isDisabled={isPending}
            />
          )}
          {canRecheck && (
            <ChoiceRow
              title="계획 다시 짜기"
              description="모두 지금 상황을 말하면 AI가 담당과 기한을 새로 짜요"
              onClick={() => setConfirming("recheck")}
              isDisabled={isPending}
            />
          )}
          <ChoiceRow
            title="보내지 않고 끝내기"
            description="아무에게도 안 가요"
            onClick={() => handlePick("keep")}
            isDisabled={isPending}
            isBusy={isPending && picked === "keep"}
          />
        </div>
        {error && !confirming && (
          <div className="mt-4">
            <Notice kind="error" tone="night">
              {error}
            </Notice>
          </div>
        )}
      </section>

      <Sheet
        isOpen={confirming !== null}
        onClose={handleClose}
        title={confirming ? CONFIRM_COPY[confirming].title : ""}
        tone="night"
      >
        {confirming === "send" && (
          <>
            <p className="mb-2 text-tiny font-medium text-night-soft">팀 소식에 올라갈 문장</p>
            <NightQuote isStrong>{vent.translated}</NightQuote>
            <p className="mt-3 text-note text-night-soft">{NAME_NOTE}</p>
          </>
        )}

        {confirming === "rule" && (
          <>
            <p className="mb-2 text-tiny font-medium text-night-soft">합의안에 있는 약속</p>
            <NightQuote>{vent.ruleClause}</NightQuote>
            <p className="mb-2 mt-4 text-tiny font-medium text-night-soft">팀 소식에 올라갈 문장</p>
            <NightQuote isStrong>{vent.ruleMessage ?? vent.translated}</NightQuote>
            <p className="mt-3 text-note text-night-soft">{NAME_NOTE}</p>
          </>
        )}

        {confirming === "recheck" && (
          <p className="text-body text-night-ink text-pretty">
            팀원 모두에게 알림이 가요. 각자 지금 상황을 말하면 AI가 담당과 기한을 새로 짜요.
            <span className="mt-2 block text-note text-night-soft">
              지금 쓴 글과 다듬은 문장은 아무에게도 안 가요.
            </span>
          </p>
        )}

        {error && confirming && (
          <div className="mt-4">
            <Notice kind="error" tone="night">
              {error}
            </Notice>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2">
          <Button tone="night" onClick={() => confirming && handlePick(confirming)} isLoading={isPending}>
            {confirming ? CONFIRM_COPY[confirming].action : "확인"}
          </Button>
          <Button tone="night" variant="quiet" onClick={handleClose} disabled={isPending}>
            취소
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
