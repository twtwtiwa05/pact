import type { ReactNode } from "react";

type Props = {
  /** 1부터 */
  number: number;
  title: string;
  description: ReactNode;
  /** 실제 화면 미리보기 */
  children: ReactNode;
};

/** 랜딩의 한 단계: 번호, 큰 제목, 한 줄 설명, 미리보기 하나 */
export function FlowStep({ number, title, description, children }: Props) {
  const headingId = `step-${number}-heading`;
  return (
    <article id={`step-${number}`} aria-labelledby={headingId} className="scroll-mt-6 border-t border-line-strong pt-10">
      <p className="text-note font-bold text-leaf tabular" aria-hidden="true">
        {String(number).padStart(2, "0")}
      </p>
      <h3 id={headingId} className="mt-2 text-[1.75rem] leading-[1.25] font-extrabold tracking-[-0.03em]">
        {title}
      </h3>
      <p className="mt-3 text-body text-pretty text-ink-soft">{description}</p>
      <div className="mt-8">{children}</div>
    </article>
  );
}

/** 문장 안의 "AI"를 눈에 띄게 한다. 장식 없이 색과 굵기만 쓴다 */
export function Ai() {
  return <strong className="font-bold text-leaf">AI</strong>;
}
