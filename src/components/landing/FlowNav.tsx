import { FLOW } from "./flow";

function ChevronRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" className="shrink-0 text-ink-faint">
      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** 다섯 단계를 한눈에 보여 주는 목록. 누르면 그 단계 설명으로 내려간다 */
export function FlowNav() {
  return (
    <nav aria-label="팀플의 다섯 단계">
      <ol className="overflow-hidden rounded-card bg-paper shadow-card">
        {FLOW.map((step, index) => (
          <li key={step.title} className="border-t border-line first:border-t-0">
            <a
              href={`#step-${index + 1}`}
              className="flex min-h-16 items-center gap-4 px-5 py-3 transition-colors duration-200 hover:bg-leaf-wash active:bg-leaf-wash"
            >
              <span
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-leaf-wash text-note font-bold text-leaf-deep tabular"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-body leading-snug font-bold">{step.title}</span>
                <span className="block text-tiny text-ink-soft">{step.summary}</span>
              </span>
              <ChevronRight />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
