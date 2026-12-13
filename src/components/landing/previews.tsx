/**
 * 랜딩의 단계별 미리보기. 실제 화면을 줄여 그린 것이고, 데이터는 데모 방(소비자행동론 팀 프로젝트)과 같다.
 * 합의안 미리보기는 HeroPaper.tsx 에 있다.
 */
import type { ReactNode } from "react";
import { Avatar, CheckIcon, Chip, LockIcon } from "@/components/ui";

/** 위 상자에서 아래 상자로 넘어가는 선과 한마디. "AI가 한 일"을 여기에 적는다 */
export function Connector({ children }: { children: ReactNode }) {
  return (
    <p className="ml-6 flex items-center gap-3 py-2 text-tiny font-bold text-leaf">
      <span className="h-8 w-px bg-leaf/45" aria-hidden="true" />
      {children}
    </p>
  );
}

function ArrowRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0 text-ink-faint">
      <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DoneMark() {
  return (
    <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-leaf text-paper" aria-hidden="true">
      <CheckIcon size={14} />
    </span>
  );
}

// ── 1. 할 일 나누기 ───────────────────────────────────────────

const SPLIT_ITEMS = [
  { title: "선행 사례·자료 조사", detail: "가게 현황과 선행 사례 2개 이상을 정리해요" },
  { title: "설문 설계와 배포", detail: "문항을 만들고 재학생에게 돌려요" },
  { title: "보고서 초안 작성", detail: "조사와 분석을 바탕으로 본문을 써요" },
] as const;
const SPLIT_TOTAL = 7;

export function SplitPreview() {
  return (
    <figure aria-label="과제 안내문이 할 일 목록으로 나뉜 예시">
      <div className="rounded-control border border-line bg-cream-deep/50 px-4 py-3">
        <p className="text-tiny font-semibold text-ink-soft">과제 안내문</p>
        <p className="mt-1 line-clamp-2 text-note text-ink-soft">
          학교 주변 가게 한 곳을 골라 문제를 진단하고 개선안을 제안한다. 재학생 50명 이상 설문, 보고서 10쪽, 발표 15분
        </p>
      </div>
      <Connector>AI가 나눈 할 일 {SPLIT_TOTAL}개</Connector>
      <ol className="overflow-hidden rounded-card bg-paper shadow-card">
        {SPLIT_ITEMS.map((item, index) => (
          <li key={item.title} className="flex gap-4 border-t border-line px-5 py-4 first:border-t-0">
            <span className="w-4 shrink-0 text-note font-semibold text-ink-faint tabular" aria-hidden="true">
              {index + 1}
            </span>
            <div className="min-w-0">
              <p className="text-note font-bold">{item.title}</p>
              <p className="mt-0.5 text-tiny text-ink-soft">{item.detail}</p>
            </div>
          </li>
        ))}
        <li className="border-t border-line px-5 py-3 text-tiny font-semibold text-ink-soft">
          외 {SPLIT_TOTAL - SPLIT_ITEMS.length}개
        </li>
      </ol>
    </figure>
  );
}

// ── 3. 할 일 챙기기 ───────────────────────────────────────────

type BoardRow = {
  title: string;
  owner: string;
  /** 팀원 순서 (아바타 색) */
  ownerIndex: number;
  due: string;
  state: "done" | "overdue" | "todo";
  label: string;
};

const BOARD_ROWS: readonly BoardRow[] = [
  { title: "설문 설계와 배포", owner: "지호", ownerIndex: 3, due: "12월 17일", state: "done", label: "완료" },
  { title: "선행 사례·자료 조사", owner: "도윤", ownerIndex: 1, due: "12월 18일", state: "overdue", label: "2일 지남" },
  { title: "설문 결과 분석", owner: "하은", ownerIndex: 2, due: "12월 23일", state: "todo", label: "3일 남음" },
];

const BOARD_CHIP = { done: "leaf", overdue: "warn", todo: "plain" } as const;
/* ui.tsx 는 클라이언트 모듈이라 그 안의 cx() 를 서버에서 부를 수 없다. 상태별 클래스를 표로 둔다 */
const BOARD_TITLE = {
  done: "truncate text-note font-bold text-ink-faint line-through",
  overdue: "truncate text-note font-bold",
  todo: "truncate text-note font-bold",
} as const;
const BOARD_META = {
  done: "text-tiny tabular text-ink-soft",
  overdue: "text-tiny tabular font-semibold text-warn",
  todo: "text-tiny tabular text-ink-soft",
} as const;

export function BoardPreview() {
  return (
    <figure aria-label="할 일 화면 예시" className="rounded-card bg-paper p-5 shadow-card">
      <p className="text-tiny text-ink-soft">최종 마감 1월 3일 · 14일 남음</p>
      <p className="mt-1 text-title font-extrabold tabular">
        7개 중 <span className="text-leaf">3개</span> 완료
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-cream-deep" aria-hidden="true">
        <span className="block h-full w-[43%] rounded-full bg-leaf" />
      </div>
      <ul className="mt-4">
        {BOARD_ROWS.map((row) => (
          <li key={row.title} className="flex items-center gap-3 border-t border-line py-3 last:pb-0">
            {row.state === "done" ? <DoneMark /> : <Avatar name={row.owner} index={row.ownerIndex} size="sm" />}
            <div className="min-w-0 flex-1">
              <p className={BOARD_TITLE[row.state]}>{row.title}</p>
              <p className={BOARD_META[row.state]}>
                {row.owner} · {row.due}
              </p>
            </div>
            <Chip kind={BOARD_CHIP[row.state]}>{row.label}</Chip>
          </li>
        ))}
      </ul>
    </figure>
  );
}

// ── 4. 솔직한 마음 전하기 ──────────────────────────────────────

export function MessagePreview() {
  return (
    <figure aria-label="화가 나서 쓴 말을 AI가 다듬은 예시">
      <div className="w-[86%] rounded-card rounded-bl-[0.25rem] bg-night px-5 py-4 text-night-ink shadow-card">
        <p className="flex items-center gap-1.5 text-tiny font-medium text-night-soft">
          <LockIcon size={13} />
          내가 쓴 글 · 나만 봐요
        </p>
        <p className="mt-2 text-body font-medium">자료 언제 줄 거야 진짜</p>
      </div>
      <Connector>AI가 다듬은 문장</Connector>
      <div className="ml-auto w-[94%] rounded-card rounded-tr-[0.25rem] border border-leaf/30 bg-leaf-wash px-5 py-4">
        <p className="text-body font-semibold text-pretty">
          ‘자료 조사’가 이틀 늦어져서 제 일정도 밀리고 있어요. 내일까지 공유해 줄 수 있을까요?
        </p>
        <p className="mt-3 text-tiny text-ink-soft">보낼지 말지는 내가 정해요</p>
      </div>
    </figure>
  );
}

// ── 5. 계획 다시 짜기 ─────────────────────────────────────────

type Change = { title: string; what: string; before: string; after: string };

const REPLAN_CHANGES: readonly Change[] = [
  { title: "선행 사례·자료 조사", what: "기한", before: "12월 18일", after: "12월 23일" },
  { title: "최종 검토와 제출", what: "담당", before: "도윤", after: "민지" },
];

export function ReplanPreview() {
  return (
    <figure aria-label="AI가 새로 짠 일정 예시" className="rounded-card bg-paper p-5 shadow-card">
      <p className="text-tiny font-bold text-leaf">AI가 새로 짠 일정</p>
      <ul className="mt-3">
        <li className="flex items-center gap-3 border-t border-line py-3">
          <DoneMark />
          <div className="min-w-0">
            <p className="truncate text-note font-bold text-ink-faint line-through">설문 설계와 배포</p>
            <p className="text-tiny text-ink-soft">끝난 일은 그대로 둬요</p>
          </div>
        </li>
        {REPLAN_CHANGES.map((change) => (
          <li key={change.title} className="border-t border-line py-3 last:pb-0">
            <p className="text-note font-bold">{change.title}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-tiny tabular">
              <span className="text-ink-soft">{change.what}</span>
              <del className="text-ink-faint">{change.before}</del>
              <ArrowRight />
              <ins className="font-bold text-leaf-deep no-underline">{change.after}</ins>
            </p>
          </li>
        ))}
      </ul>
    </figure>
  );
}
