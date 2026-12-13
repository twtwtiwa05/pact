"use client";

import { useState } from "react";
import { ventChoose, ventWrite } from "@/lib/api-client";
import { MAX_VENT_LENGTH } from "@/lib/config";
import type { VentChoice } from "@/lib/view-types";
import { useAction, useRoom } from "@/components/room/RoomShell";
import { Button, Heading, Notice, Screen, TypingDots } from "@/components/ui";
import { useNightTone } from "@/components/useNightTone";
import { VentDone } from "@/components/vent/VentDone";
import { NIGHT_TEXTAREA_CLASS, NightQuote, PrivacyLine } from "@/components/vent/VentParts";
import { VentResult } from "@/components/vent/VentResult";

const MIN_VENT_LENGTH = 2;

type Picked = { ventId: string; choice: VentChoice };

export default function VentPage() {
  useNightTone();
  const { room, href } = useRoom();
  const write = useAction();
  const choose = useAction();
  const [text, setText] = useState("");
  /** 방금 고른 선택. 서버에 반영된 것이 확인되면 마무리 화면을 보여 준다 */
  const [picked, setPicked] = useState<Picked | null>(null);

  const openVent = room.vent && room.vent.choice === null ? room.vent : null;
  const isFinished = picked !== null && room.vent?.id === picked.ventId && room.vent.choice !== null;
  const trimmed = text.trim();

  const handleWrite = async () => {
    setPicked(null);
    const next = await write.run(() => ventWrite(room.code, trimmed));
    if (next) setText("");
  };

  const handleChoose = (choice: VentChoice) => {
    if (!openVent) return;
    const ventId = openVent.id;
    setPicked({ ventId, choice });
    void choose.run(() => ventChoose(room.code, ventId, choice));
  };

  if (isFinished && picked) {
    return (
      <Screen tone="night" backHref={href()} eyebrow={room.name}>
        <PrivacyLine />
        <VentDone
          choice={picked.choice}
          roomHref={href()}
          newsHref={href("news")}
          talkHref={href("talk")}
          onAgain={() => setPicked(null)}
        />
      </Screen>
    );
  }

  if (write.isPending) {
    return (
      <Screen tone="night" backHref={href()} eyebrow={room.name}>
        <PrivacyLine />
        <NightQuote isFaint>{trimmed}</NightQuote>
        <div className="mt-8 flex items-center gap-3 text-night-soft" aria-live="polite">
          <TypingDots tone="night" />
          <span className="text-note">읽고 있어요</span>
        </div>
      </Screen>
    );
  }

  if (openVent) {
    return (
      <Screen tone="night" backHref={href()} eyebrow={room.name}>
        <PrivacyLine />
        <VentResult
          key={openVent.id}
          vent={openVent}
          canRecheck={room.status === "active"}
          isPending={choose.isPending}
          error={choose.error}
          onChoose={handleChoose}
        />
      </Screen>
    );
  }

  return (
    <Screen
      tone="night"
      backHref={href()}
      eyebrow={room.name}
      footer={
        <Button tone="night" onClick={handleWrite} disabled={trimmed.length < MIN_VENT_LENGTH}>
          다듬어 보기
        </Button>
      }
    >
      <PrivacyLine />
      <Heading
        tone="night"
        size="display"
        title="무슨 일이 있었나요?"
        description="편하게 쓰면 AI가 팀에 전할 말로 다듬어 줘요"
      />

      <label htmlFor="vent-text" className="sr-only">
        하고 싶은 말
      </label>
      <textarea
        id="vent-text"
        rows={9}
        maxLength={MAX_VENT_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="예) 자료 주기로 한 날이 이틀 지났는데 아무 말이 없어요"
        className={NIGHT_TEXTAREA_CLASS}
      />
      <p className="mt-2 text-right text-tiny text-night-soft tabular">
        {text.length}/{MAX_VENT_LENGTH}
      </p>

      {write.error && (
        <div className="mt-4">
          <Notice kind="error" tone="night">
            {write.error}
          </Notice>
        </div>
      )}

      <ol className="mt-8 flex flex-col gap-3 text-note text-night-soft">
        <li className="flex gap-3">
          <span className="font-bold text-night-leaf tabular">1</span>
          <span>AI가 지금 상황을 정리해요</span>
        </li>
        <li className="flex gap-3">
          <span className="font-bold text-night-leaf tabular">2</span>
          <span>팀에 전할 수 있는 말로 다듬어요</span>
        </li>
        <li className="flex gap-3">
          <span className="font-bold text-night-leaf tabular">3</span>
          <span>보낼지 말지는 내가 정해요</span>
        </li>
      </ol>
    </Screen>
  );
}
