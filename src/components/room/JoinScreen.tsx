"use client";

/**
 * 입장 화면. 방 링크로 처음 들어온 사람이 자기 이름을 고르고 비밀번호 4자리를 정한다.
 * 다시 들어올 때는 같은 비밀번호를 입력한다. 계정은 없다.
 */
import { useState } from "react";
import type { KeyboardEvent } from "react";
import { errorMessage, joinRoom } from "@/lib/api-client";
import { PIN_LENGTH, SERVICE_NAME } from "@/lib/config";
import { formatDate } from "@/lib/format";
import type { LobbyView, RoomView } from "@/lib/view-types";
import { Avatar, Button, Chip, cx, Heading, Notice, Screen } from "@/components/ui";

type Props = {
  lobby: LobbyView;
  onJoined: (room: RoomView) => void;
};

export function JoinScreen({ lobby, onJoined }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedIndex = lobby.members.findIndex((member) => member.id === selectedId);
  const selected = selectedIndex >= 0 ? lobby.members[selectedIndex] : null;

  const handleSelect = (memberId: string) => {
    setSelectedId(memberId);
    setPin("");
    setError(null);
  };

  const handleBack = () => {
    setSelectedId(null);
    setPin("");
    setError(null);
  };

  const handleSubmit = async () => {
    if (!selected || pin.length !== PIN_LENGTH || isPending) return;
    setIsPending(true);
    setError(null);
    try {
      onJoined(await joinRoom(lobby.code, selected.id, pin));
    } catch (caught) {
      setError(errorMessage(caught));
      setPin("");
      setIsPending(false);
    }
  };

  if (!selected) {
    return (
      <Screen eyebrow={SERVICE_NAME}>
        <p className="mb-2 text-note font-semibold text-ink-soft tabular">
          {lobby.name} · 마감 {formatDate(lobby.deadline)}
        </p>
        <Heading title="내 이름을 골라 주세요" description="비밀번호를 정하면 그 사람만 들어갈 수 있어요" />
        {lobby.members.length === 0 ? (
          <Notice kind="error">이 방에는 팀원이 없어요. 방을 만든 사람에게 링크를 다시 받아 주세요.</Notice>
        ) : (
          <ul className="overflow-hidden rounded-card bg-paper shadow-card">
            {lobby.members.map((member, index) => (
              <li key={member.id} className="border-b border-line last:border-b-0">
                <button
                  type="button"
                  onClick={() => handleSelect(member.id)}
                  className="group flex h-[4.5rem] w-full items-center gap-4 px-4 text-left transition-colors hover:bg-cream/60 active:bg-cream"
                >
                  <Avatar name={member.name} index={index} />
                  <span className="min-w-0 flex-1 truncate text-lead font-semibold">{member.name}</span>
                  {member.joined && <Chip kind="leaf">입장함</Chip>}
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
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 text-tiny text-ink-faint">다른 사람 이름으로는 들어가지 말아 주세요</p>
      </Screen>
    );
  }

  const isFirstVisit = !selected.joined;

  return (
    <Screen
      eyebrow={lobby.name}
      footer={
        <>
          {error && <Notice kind="error">{error}</Notice>}
          <Button onClick={handleSubmit} isLoading={isPending} disabled={pin.length !== PIN_LENGTH}>
            {isPending ? "들어가는 중" : "들어가기"}
          </Button>
          <Button variant="quiet" onClick={handleBack} disabled={isPending}>
            이름 다시 고르기
          </Button>
        </>
      }
    >
      <div className="mb-6 flex items-center gap-3">
        <Avatar name={selected.name} index={selectedIndex} />
        <span className="text-lead font-semibold">{selected.name}</span>
      </div>
      <Heading
        title={isFirstVisit ? `비밀번호 ${PIN_LENGTH}자리를 정해 주세요` : "비밀번호를 입력해 주세요"}
        description={
          isFirstVisit
            ? "다시 들어올 때 써요. 잊으면 찾을 수 없으니 기억해 두세요."
            : `처음 들어올 때 정한 숫자 ${PIN_LENGTH}자리예요`
        }
      />
      <PinInput value={pin} onChange={setPin} onEnter={handleSubmit} isMasked={!isFirstVisit} isDisabled={isPending} />
    </Screen>
  );
}

type PinInputProps = {
  value: string;
  onChange: (value: string) => void;
  onEnter: () => void;
  /** 다시 들어올 때는 숫자를 가린다. 처음 정할 때는 오타가 없게 보여 준다 */
  isMasked: boolean;
  isDisabled: boolean;
};

/** 네 칸짜리 숫자 입력. 보이지 않는 input 하나가 실제 값을 받는다 */
function PinInput({ value, onChange, onEnter, isMasked, isDisabled }: PinInputProps) {
  const [isFocused, setIsFocused] = useState(false);

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") onEnter();
  };

  return (
    <label className="relative block w-fit">
      <span className="sr-only">비밀번호 숫자 {PIN_LENGTH}자리</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, PIN_LENGTH))}
        onKeyDown={handleKeyDown}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        disabled={isDisabled}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        autoFocus
        maxLength={PIN_LENGTH}
        className="absolute inset-0 h-full w-full cursor-pointer text-[16px] opacity-0"
      />
      <span className="flex gap-3" aria-hidden="true">
        {Array.from({ length: PIN_LENGTH }, (_, index) => {
          const digit = value[index];
          const isActive = isFocused && index === Math.min(value.length, PIN_LENGTH - 1);
          return (
            <span
              key={index}
              className={cx(
                "flex h-[4.25rem] w-14 items-center justify-center rounded-control border bg-paper text-title font-bold tabular transition-[border-color,box-shadow] duration-200",
                isActive ? "border-leaf shadow-[0_0_0_4px_rgb(47_107_79/0.12)]" : digit ? "border-ink-faint" : "border-line-strong",
              )}
            >
              {digit ? (isMasked ? <span className="size-3 rounded-full bg-ink" /> : digit) : null}
            </span>
          );
        })}
      </span>
    </label>
  );
}
