"use client";

import { MAX_MEMBERS, MAX_NAME_LENGTH, MIN_MEMBERS } from "@/lib/config";
import { Avatar, INPUT_CLASS } from "@/components/ui";
import { emptyMember } from "./draft";
import type { DraftMember } from "./draft";

type Props = {
  members: DraftMember[];
  onChange: (members: DraftMember[]) => void;
};

/** 방 만들기 4단계: 팀원 이름과 (선택) 이메일. 첫 번째 칸이 방을 만드는 나다 */
export function StepMembers({ members, onChange }: Props) {
  const update = (key: string, patch: Partial<DraftMember>) => {
    onChange(members.map((member) => (member.key === key ? { ...member, ...patch } : member)));
  };

  const canRemove = members.length > MIN_MEMBERS;
  const canAdd = members.length < MAX_MEMBERS;

  return (
    <div className="flex flex-col gap-3">
      <ul className="overflow-hidden rounded-card bg-paper shadow-card">
        {members.map((member, index) => (
          <li key={member.key} className="animate-fade border-b border-line p-4 last:border-b-0">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex items-center gap-2.5 text-note font-semibold">
                <Avatar name={member.name.trim() || "?"} index={index} size="sm" />
                {index === 0 ? "나" : `팀원 ${index + 1}`}
              </span>
              {index > 0 && canRemove && (
                <button
                  type="button"
                  onClick={() => onChange(members.filter((other) => other.key !== member.key))}
                  className="h-9 rounded-chip px-2 text-tiny font-medium text-ink-faint transition-colors hover:text-ink"
                >
                  빼기
                </button>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <input
                value={member.name}
                onChange={(event) => update(member.key, { name: event.target.value })}
                maxLength={MAX_NAME_LENGTH}
                placeholder="이름"
                aria-label={`${index + 1}번째 팀원 이름`}
                autoComplete="off"
                className={INPUT_CLASS}
              />
              <input
                type="email"
                inputMode="email"
                value={member.email}
                onChange={(event) => update(member.key, { email: event.target.value })}
                maxLength={120}
                placeholder="이메일 (선택)"
                aria-label={`${index + 1}번째 팀원 이메일`}
                autoComplete="off"
                className={INPUT_CLASS}
              />
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => onChange([...members, emptyMember()])}
        disabled={!canAdd}
        className="h-14 rounded-control bg-cream-deep text-note font-semibold text-ink-soft transition-colors hover:text-leaf-deep disabled:opacity-40"
      >
        팀원 추가
      </button>
      <p className="text-center text-tiny text-ink-faint tabular">
        {MIN_MEMBERS}~{MAX_MEMBERS}명 · 빈칸은 빼고 만들어요
      </p>
    </div>
  );
}
