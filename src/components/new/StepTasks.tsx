"use client";

import { MAX_WORK_ITEMS, MIN_WORK_ITEMS } from "@/lib/config";
import { EFFORT_LABEL } from "@/lib/format";
import type { Effort } from "@/lib/view-types";
import { Chip, cx } from "@/components/ui";
import { emptyItem } from "./draft";
import type { DraftItem } from "./draft";

type Props = {
  deliverables: string[];
  items: DraftItem[];
  onChange: (items: DraftItem[]) => void;
};

const EFFORTS: Effort[] = ["S", "M", "L"];

/** 방 만들기 3단계: AI가 나눈 할 일을 방을 만드는 사람이 확인하고 고친다 */
export function StepTasks({ deliverables, items, onChange }: Props) {
  const update = (key: string, patch: Partial<DraftItem>) => {
    onChange(items.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  const remove = (key: string) => {
    onChange(
      items
        .filter((item) => item.key !== key)
        .map((item) => ({ ...item, dependsOn: item.dependsOn.filter((dependency) => dependency !== key) })),
    );
  };

  const canAdd = items.length < MAX_WORK_ITEMS;

  return (
    <div className="flex flex-col gap-6">
      {deliverables.length > 0 && (
        <div>
          <p className="mb-2 text-tiny font-semibold text-ink-faint">내야 하는 것</p>
          <ul className="flex flex-wrap gap-1.5">
            {deliverables.map((deliverable) => (
              <li key={deliverable}>
                <Chip kind="leaf">{deliverable}</Chip>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ol className="overflow-hidden rounded-card bg-paper shadow-card">
        {items.map((item, index) => (
          <li key={item.key} className="animate-fade border-b border-line p-4 last:border-b-0">
            <div className="flex items-center gap-3">
              <span className="w-5 shrink-0 text-center text-note font-bold text-leaf tabular">{index + 1}</span>
              <input
                value={item.title}
                onChange={(event) => update(item.key, { title: event.target.value })}
                maxLength={40}
                placeholder="할 일 이름"
                aria-label={`${index + 1}번 할 일 이름`}
                className="h-11 min-w-0 flex-1 rounded-chip border border-transparent bg-transparent px-2 text-body font-semibold outline-none transition-colors hover:border-line focus:border-leaf focus:bg-white"
              />
              <button
                type="button"
                onClick={() => remove(item.key)}
                aria-label={`${item.title || `${index + 1}번 할 일`} 빼기`}
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-cream-deep hover:text-ink"
              >
                <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="m5.5 5.5 9 9m0-9-9 9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            {item.detail && <p className="mt-1 pl-10 text-tiny text-ink-soft">{item.detail}</p>}

            <div className="mt-3 flex items-center gap-2 pl-10" role="group" aria-label="분량">
              <span className="text-tiny text-ink-faint">분량</span>
              {EFFORTS.map((effort) => (
                <button
                  key={effort}
                  type="button"
                  aria-pressed={item.effort === effort}
                  onClick={() => update(item.key, { effort })}
                  className={cx(
                    "h-8 rounded-full px-3 text-tiny font-semibold transition-colors",
                    item.effort === effort
                      ? "bg-leaf text-paper"
                      : "border border-line-strong text-ink-soft hover:border-ink-faint hover:text-ink",
                  )}
                >
                  {EFFORT_LABEL[effort]}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => onChange([...items, emptyItem()])}
          disabled={!canAdd}
          className="h-14 rounded-control bg-cream-deep text-note font-semibold text-ink-soft transition-colors hover:text-leaf-deep disabled:opacity-40"
        >
          할 일 추가
        </button>
        <p className="text-center text-tiny text-ink-faint tabular">
          지금 {items.length}개 · {MIN_WORK_ITEMS}~{MAX_WORK_ITEMS}개가 적당해요
        </p>
      </div>
    </div>
  );
}
