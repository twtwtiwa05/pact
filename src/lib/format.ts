/**
 * 날짜·문구 표시용 순수 함수. 서버와 브라우저 양쪽에서 쓴다.
 * 날짜는 모두 한국 시간(KST) 기준의 YYYY-MM-DD 문자열로 다룬다.
 */

const DAY_MS = 86_400_000;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"] as const;

/** 시각을 KST 날짜(YYYY-MM-DD)로 바꾼다 */
export function toKstDate(date: Date): string {
  return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 10);
}

/** YYYY-MM-DD 를 UTC 자정 기준 ms 로 (날짜 계산용) */
function dayNumber(ymd: string): number {
  return Math.floor(Date.parse(`${ymd}T00:00:00Z`) / DAY_MS);
}

export function isValidYmd(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

/** to - from (일). to 가 더 뒤면 양수 */
export function diffDays(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

export function addDays(ymd: string, days: number): string {
  return new Date((dayNumber(ymd) + days) * DAY_MS).toISOString().slice(0, 10);
}

export function weekdayOf(ymd: string): string {
  return WEEKDAYS[new Date(`${ymd}T00:00:00Z`).getUTCDay()];
}

/** "12월 20일 (일)" */
export function formatDate(ymd: string): string {
  const [, month, day] = ymd.split("-").map(Number);
  return `${month}월 ${day}일 (${weekdayOf(ymd)})`;
}

/** "12.20" — 좁은 표 칸용 */
export function formatDateShort(ymd: string): string {
  const [, month, day] = ymd.split("-").map(Number);
  return `${month}.${day}`;
}

/** "2026년 12월 13일" — 합의안 날짜용 */
export function formatDateLong(ymd: string): string {
  const [year, month, day] = ymd.split("-").map(Number);
  return `${year}년 ${month}월 ${day}일`;
}

/** 남은 날을 사람 말로: "오늘까지", "3일 남음", "2일 지남" */
export function formatDaysLeft(daysLeft: number): string {
  if (daysLeft === 0) return "오늘까지";
  if (daysLeft > 0) return `${daysLeft}일 남음`;
  return `${Math.abs(daysLeft)}일 지남`;
}

/** ISO 시각을 "12월 13일 오후 4:20" 으로 */
export function formatDateTime(iso: string): string {
  const kst = new Date(new Date(iso).getTime() + KST_OFFSET_MS);
  const hour = kst.getUTCHours();
  const minute = String(kst.getUTCMinutes()).padStart(2, "0");
  const period = hour < 12 ? "오전" : "오후";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일 ${period} ${hour12}:${minute}`;
}

export const EFFORT_LABEL: Record<"S" | "M" | "L", string> = {
  S: "적음",
  M: "보통",
  L: "많음",
};

/** 받침 유무에 따라 조사를 고른다: josa("민지", "이", "가") → "가" */
export function josa(word: string, withBatchim: string, withoutBatchim: string): string {
  const last = word.charCodeAt(word.length - 1);
  const isHangul = last >= 0xac00 && last <= 0xd7a3;
  if (!isHangul) return withoutBatchim;
  return (last - 0xac00) % 28 === 0 ? withoutBatchim : withBatchim;
}
