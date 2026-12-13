import { INTRO_MAX_TURNS, INTRO_MIN_TURNS, RECHECK_MAX_TURNS, RECHECK_MIN_TURNS } from "@/lib/config";
import type { SummaryField, TalkKind } from "@/lib/types";

export const maxTurnsFor = (kind: TalkKind): number => (kind === "intro" ? INTRO_MAX_TURNS : RECHECK_MAX_TURNS);
export const minTurnsFor = (kind: TalkKind): number => (kind === "intro" ? INTRO_MIN_TURNS : RECHECK_MIN_TURNS);

/** 요약 칸의 종류와 화면에 보이는 이름. 순서도 이대로다 */
export const SUMMARY_LABELS: Record<TalkKind, ReadonlyArray<{ key: string; label: string }>> = {
  intro: [
    { key: "availability", label: "되는 시간과 안 되는 시간" },
    { key: "wants", label: "잘하거나 하고 싶은 작업" },
    { key: "avoids", label: "피하고 싶은 작업" },
    { key: "concerns", label: "팀에 바라는 점" },
    { key: "canDoMore", label: "더 할 수 있는 것" },
  ],
  recheck: [
    { key: "progress", label: "지금까지의 진행 상황" },
    { key: "changes", label: "바뀐 사정" },
    { key: "requests", label: "계획에서 바꾸고 싶은 것" },
  ],
};

export const EMPTY_SUMMARY_VALUE = "따로 말하지 않았어요";

/** AI가 준 칸별 값을 정해진 순서와 이름의 SummaryField 목록으로 만든다 */
export function toSummaryFields(kind: TalkKind, values: Record<string, string>): SummaryField[] {
  return SUMMARY_LABELS[kind].map(({ key, label }) => ({
    key,
    label,
    value: (values[key] ?? "").trim() || EMPTY_SUMMARY_VALUE,
  }));
}

/** AI 입력용: "되는 시간과 안 되는 시간: ..." 줄 묶음 */
export function summaryToText(summary: SummaryField[]): string {
  return summary.map((field) => `- ${field.label}: ${field.value}`).join("\n");
}
