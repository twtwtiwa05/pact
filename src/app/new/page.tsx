"use client";

/**
 * 방 만들기. 한 화면에 한 가지 일만 하는 단계형이다.
 * ① 과제 이름·마감일 → ② 안내문(글 또는 PDF) → ③ AI가 나눈 할 일 확인·수정 → ④ 팀원 → 완료(링크 복사)
 */
import { useState } from "react";
import type { ReactNode } from "react";
import { analyzeBrief, createRoom, errorMessage } from "@/lib/api-client";
import { MAX_ROOM_NAME_LENGTH } from "@/lib/config";
import { toKstDate } from "@/lib/format";
import { Button, Field, Heading, INPUT_CLASS, Notice, ProgressDots, Screen } from "@/components/ui";
import {
  briefForRoom,
  emptyMember,
  toDraftItems,
  toWorkItems,
  validateBasics,
  validateBrief,
  validateItems,
  validateMembers,
} from "@/components/new/draft";
import type { BriefDraft, DraftItem, DraftMember } from "@/components/new/draft";
import { ReadingBrief, StepBrief } from "@/components/new/StepBrief";
import { StepDone, StepDoneActions } from "@/components/new/StepDone";
import { StepMembers } from "@/components/new/StepMembers";
import { StepTasks } from "@/components/new/StepTasks";

type StepId = "basics" | "brief" | "tasks" | "members" | "done";

const STEP_ORDER: StepId[] = ["basics", "brief", "tasks", "members"];
const INITIAL_MEMBER_ROWS = 4;

const HEADINGS: Record<Exclude<StepId, "done">, { title: string; description: string }> = {
  basics: {
    title: "어떤 과제인가요?",
    description: "과제 이름과 마감일만 알려 주세요",
  },
  brief: {
    title: "과제 안내문을 넣어 주세요",
    description: "AI가 읽고 할 일을 나눠요. 공지 글을 그대로 붙여 넣어도 돼요.",
  },
  tasks: {
    title: "할 일을 이렇게 나눴어요",
    description: "이름을 고치거나 빼고 더해 주세요. 누가 맡을지는 나중에 정해요.",
  },
  members: {
    title: "누구와 함께하나요?",
    description: "첫 칸이 나예요. 이메일은 알림용이라 비워도 돼요.",
  },
};

export default function NewRoomPage() {
  const [step, setStep] = useState<StepId>("basics");
  const [name, setName] = useState("");
  const [deadline, setDeadline] = useState("");
  const [brief, setBrief] = useState<BriefDraft>({ mode: "text", text: "", file: null });
  const [deliverables, setDeliverables] = useState<string[]>([]);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [members, setMembers] = useState<DraftMember[]>(() =>
    Array.from({ length: INITIAL_MEMBER_ROWS }, () => emptyMember()),
  );
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);

  const today = toKstDate(new Date());

  const goTo = (next: StepId) => {
    setError(null);
    setStep(next);
    window.scrollTo({ top: 0 });
  };

  const handleBasicsNext = () => {
    const problem = validateBasics(name, deadline, today);
    if (problem) return setError(problem);
    goTo("brief");
  };

  const handleAnalyze = async () => {
    const problem = validateBrief(brief);
    if (problem) return setError(problem);
    setIsBusy(true);
    setError(null);
    try {
      const result = await analyzeBrief({
        name: name.trim(),
        deadline,
        text: brief.mode === "text" ? brief.text.trim() : undefined,
        file: brief.mode === "pdf" ? (brief.file ?? undefined) : undefined,
      });
      setDeliverables(result.deliverables);
      setItems(toDraftItems(result.workItems));
      goTo("tasks");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  };

  const handleTasksNext = () => {
    const problem = validateItems(items);
    if (problem) return setError(problem);
    goTo("members");
  };

  const handleCreate = async () => {
    const filled = members.filter((member) => member.name.trim() || member.email.trim());
    const problem = validateMembers(filled);
    if (problem) return setError(problem);
    setIsBusy(true);
    setError(null);
    try {
      const created = await createRoom({
        name: name.trim(),
        deadline,
        brief: briefForRoom(brief),
        deliverables,
        workItems: toWorkItems(items),
        members: filled.map((member) => ({ name: member.name.trim(), email: member.email.trim() })),
      });
      setCode(created.code);
      goTo("done");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  };

  if (step === "done" && code) {
    return (
      <Screen eyebrow="방 만들기" footer={<StepDoneActions code={code} name={name.trim()} />}>
        <StepDone code={code} name={name.trim()} />
      </Screen>
    );
  }

  const isReading = step === "brief" && isBusy;
  if (isReading) {
    return (
      <Screen eyebrow="방 만들기" className="flex flex-col">
        <ReadingBrief />
      </Screen>
    );
  }

  const activeStep: Exclude<StepId, "done"> = step === "done" ? "members" : step;
  const heading = HEADINGS[activeStep];

  const actions: Record<Exclude<StepId, "done">, ReactNode> = {
    basics: <Button onClick={handleBasicsNext}>다음</Button>,
    brief: (
      <>
        <Button onClick={handleAnalyze}>AI로 할 일 나누기</Button>
        <Button variant="quiet" onClick={() => goTo("basics")}>
          이전
        </Button>
      </>
    ),
    tasks: (
      <>
        <Button onClick={handleTasksNext}>다음</Button>
        <Button variant="quiet" onClick={() => goTo("brief")}>
          안내문 다시 넣기
        </Button>
      </>
    ),
    members: (
      <>
        <Button onClick={handleCreate} isLoading={isBusy}>
          {isBusy ? "방 만드는 중" : "방 만들기"}
        </Button>
        <Button variant="quiet" onClick={() => goTo("tasks")} disabled={isBusy}>
          이전
        </Button>
      </>
    ),
  };

  return (
    <Screen
      backHref={activeStep === "basics" ? "/" : undefined}
      backLabel="처음으로"
      eyebrow="방 만들기"
      aside={<ProgressDots total={STEP_ORDER.length} current={STEP_ORDER.indexOf(activeStep)} />}
      footer={
        <>
          {error && <Notice kind="error">{error}</Notice>}
          {actions[activeStep]}
        </>
      }
    >
      <div key={activeStep} className="animate-rise">
        <Heading title={heading.title} description={heading.description} />

        {activeStep === "basics" && (
          <div className="flex flex-col gap-6">
            <Field label="과제 이름" htmlFor="room-name" hint="팀원이 보고 알아볼 이름이면 돼요">
              <input
                id="room-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={MAX_ROOM_NAME_LENGTH}
                placeholder="예) 소비자행동론 기말 팀플"
                autoComplete="off"
                className={INPUT_CLASS}
              />
            </Field>
            <Field label="최종 마감일" htmlFor="room-deadline" hint="중간 기한은 AI가 나눠요">
              <input
                id="room-deadline"
                type="date"
                value={deadline}
                min={today}
                onChange={(event) => setDeadline(event.target.value)}
                className={INPUT_CLASS}
              />
            </Field>
          </div>
        )}

        {activeStep === "brief" && <StepBrief brief={brief} onChange={setBrief} />}
        {activeStep === "tasks" && <StepTasks deliverables={deliverables} items={items} onChange={setItems} />}
        {activeStep === "members" && <StepMembers members={members} onChange={setMembers} />}
      </div>
    </Screen>
  );
}
