import { SERVICE_NAME, SERVICE_NAME_GLOSS, SERVICE_TAGLINE } from "@/lib/config";
import { LinkButton } from "@/components/ui";
import { DemoStartButton } from "@/components/landing/DemoStartButton";
import { FLOW } from "@/components/landing/flow";
import { FlowNav } from "@/components/landing/FlowNav";
import { Ai, FlowStep } from "@/components/landing/FlowStep";
import { HeroPaper } from "@/components/landing/HeroPaper";
import { BoardPreview, MessagePreview, ReplanPreview, SplitPreview } from "@/components/landing/previews";

const PROMISES = [
  {
    title: "다른 팀원에게는 합의안만 보여요",
    body: "내가 쓴 글과 AI와 나눈 대화는 어느 화면에도 나오지 않아요",
  },
  {
    title: "다듬은 문장도 내가 보내야 팀에 가요",
    body: "보내기를 누르기 전에는 아무에게도 가지 않아요",
  },
  {
    title: "익명까지 약속하진 않아요",
    body: "팀이 작으면 누가 한 말인지 짐작될 수 있어서, 말투를 다듬어 전해요",
  },
] as const;

/** "팀플 스트레스는 이제 그만, 감정 말고 PACT로" → 쉼표에서 두 줄로 나눈다. 쉼표는 화면에 쓰지 않는다 */
function splitTagline(tagline: string): { lead: string; punch: string } {
  const [lead, ...rest] = tagline.split(", ");
  return { lead, punch: rest.join(", ") };
}

function StartActions() {
  return (
    <div className="flex flex-col gap-3">
      <DemoStartButton variant="primary" />
      <LinkButton href="/new" variant="secondary">
        우리 팀 방 만들기
      </LinkButton>
    </div>
  );
}

export default function LandingPage() {
  const { lead, punch } = splitTagline(SERVICE_TAGLINE);

  return (
    <div className="overflow-x-clip pb-20">
      <main className="column">
        <section aria-labelledby="hero-heading" className="animate-rise pt-10">
          <p className="font-serif text-[clamp(4.5rem,23vw,6rem)] leading-[0.95] font-black tracking-[-0.02em]">
            {SERVICE_NAME}
          </p>
          <p className="mt-2 text-note font-semibold text-ink-soft">{SERVICE_NAME_GLOSS}</p>
          <h1 id="hero-heading" className="mt-7">
            <span className="block text-[1.625rem] leading-snug font-bold tracking-[-0.025em]">{lead}</span>
            {punch && (
              <span className="mt-1 block text-[clamp(2.25rem,12.2vw,3.25rem)] leading-[1.15] font-extrabold tracking-[-0.045em] text-leaf">
                {punch}
              </span>
            )}
          </h1>
          <p className="mt-4 text-lead text-pretty text-ink-soft">
            할 일 나누기부터 하기 어려운 말까지 <Ai />가 같이 해요
          </p>

          <div className="mt-8">
            <StartActions />
          </div>
          <p className="mt-3 text-tiny text-ink-soft">데모는 가입 없이 혼자서 끝까지 해 볼 수 있어요</p>
        </section>

        <section aria-labelledby="flow-heading" className="mt-16">
          <h2 id="flow-heading" className="text-display font-extrabold">
            과제 받은 날부터
            <br />
            제출하는 날까지
          </h2>
          <p className="mt-3 text-body text-ink-soft">
            팀플에서 생기는 일 다섯 가지를 <Ai />가 이렇게 도와요
          </p>
          <div className="mt-6">
            <FlowNav />
          </div>

          <div className="mt-16 flex flex-col gap-16">
            <FlowStep
              number={1}
              title={FLOW[0].title}
              description={
                <>
                  과제 안내문을 넣으면 <Ai />가 할 일 목록으로 나눠요
                </>
              }
            >
              <SplitPreview />
            </FlowStep>

            <FlowStep
              number={2}
              title={FLOW[1].title}
              description={
                <>
                  각자 <Ai />
                  에게 따로 말하면 담당·기한·팀 룰이 담긴 합의안 한 장이 나와요
                </>
              }
            >
              <HeroPaper />
            </FlowStep>

            <FlowStep
              number={3}
              title={FLOW[2].title}
              description="누가 무엇을 언제까지 하는지 한눈에 보이고, 기한이 지나면 표시돼요"
            >
              <BoardPreview />
            </FlowStep>

            <FlowStep
              number={4}
              title={FLOW[3].title}
              description={
                <>
                  화가 나서 쓴 말을 <Ai />가 팀에 전할 수 있는 말로 다듬어 줘요
                </>
              }
            >
              <MessagePreview />
            </FlowStep>

            <FlowStep
              number={5}
              title={FLOW[4].title}
              description={
                <>
                  일정이 틀어지면 끝난 일은 그대로 두고 <Ai />가 남은 일정을 새로 짜요
                </>
              }
            >
              <ReplanPreview />
            </FlowStep>
          </div>
        </section>

        <section aria-labelledby="promise-heading" className="mt-20 rounded-card bg-ink px-6 py-8 text-paper shadow-card">
          <h2 id="promise-heading" className="text-[1.75rem] leading-[1.25] font-extrabold tracking-[-0.03em]">
            내가 쓴 글은
            <br />
            나와 AI만 봐요
          </h2>
          <ul className="mt-6 space-y-5">
            {PROMISES.map((promise) => (
              <li key={promise.title}>
                <h3 className="text-body font-bold">{promise.title}</h3>
                <p className="mt-1 text-note text-night-soft">{promise.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="start-heading" className="mt-20">
          <h2 id="start-heading" className="text-display font-extrabold">
            이제 팀플은
            <br />
            {SERVICE_NAME}와 함께
          </h2>
          <p className="mt-3 text-body text-ink-soft">단톡에 링크 하나면 시작돼요. 로그인도 앱 설치도 필요 없어요</p>
          <div className="mt-8">
            <StartActions />
          </div>
        </section>
      </main>

      <footer className="column mt-16 border-t border-line pt-6 text-tiny text-ink-soft">
        <p>
          <span className="font-serif font-black text-ink">{SERVICE_NAME}</span> · AI와 같이 하는 편안한 팀플
        </p>
      </footer>
    </div>
  );
}
