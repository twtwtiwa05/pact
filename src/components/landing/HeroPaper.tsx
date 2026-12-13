import { Avatar } from "@/components/ui";
import { Connector } from "./previews";

const MEMBERS = ["민지", "도윤", "하은", "지호"] as const;

const ASSIGNMENTS = [
  { title: "설문 설계와 배포", owner: "지호", due: "12월 17일" },
  { title: "선행 사례·자료 조사", owner: "도윤", due: "12월 18일" },
  { title: "보고서 초안 작성", owner: "민지", due: "12월 24일" },
] as const;

/**
 * 랜딩 2단계(역할과 일정 짜기)의 미리보기이자 이 화면에서 가장 공들인 한 장.
 * 네 명이 각자 따로 말한 것이 담당·기한·팀 룰이 적힌 합의안 종이가 되고, 모두 동의하면 확정 도장이 찍힌다.
 */
export function HeroPaper() {
  return (
    <figure aria-label="AI가 쓴 합의안 예시" className="pb-6">
      <div className="flex items-center gap-3">
        <span className="flex gap-1">
          {MEMBERS.map((name, index) => (
            <Avatar key={name} name={name} index={index} size="sm" />
          ))}
        </span>
        <p className="text-tiny font-semibold text-ink-soft">네 명이 각자 AI에게 따로 말했어요</p>
      </div>

      <Connector>AI가 쓴 합의안</Connector>

      <div className="relative rotate-[0.6deg] rounded-paper bg-paper px-5 pt-5 pb-8 shadow-paper">
        <div className="flex items-baseline justify-between border-b border-ink/80 pb-2">
          <p className="font-serif text-lead font-semibold tracking-tight">합의안</p>
          <p className="text-tiny text-ink-soft">소비자행동론 팀 프로젝트</p>
        </div>

        <ul>
          {ASSIGNMENTS.map((item) => (
            <li key={item.title} className="flex items-baseline justify-between gap-3 border-b border-line py-3">
              <p className="min-w-0 truncate text-note font-bold">{item.title}</p>
              <p className="shrink-0 text-tiny text-ink-soft tabular">
                {item.owner} · {item.due}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-tiny text-ink-soft">설문을 직접 만들어 돌려 보고 싶다고 해서요</p>

        <div className="mt-5 pr-16">
          <p className="text-tiny font-semibold text-ink-soft">팀 룰</p>
          <p className="mt-1 flex gap-2 text-note font-semibold">
            <span className="font-serif text-leaf" aria-hidden="true">
              1
            </span>
            단톡 질문에는 24시간 안에 답해요
          </p>
        </div>

        <span
          className="absolute -right-1 -bottom-5 inline-flex size-[4.5rem] -rotate-[11deg] items-center justify-center rounded-full border-[3px] border-leaf font-serif text-lead font-black text-leaf outline-1 outline-offset-[-6px] outline-leaf/45"
          aria-hidden="true"
        >
          확정
        </span>
      </div>
    </figure>
  );
}
