import { describe, expect, test } from "vitest";
import type { WorkItem } from "@/lib/types";
import { checkAgreement, checkTranslated, longestCommonRun } from "./guard";
import type { AgreementCheckContext } from "./guard";
import type { AgreementOutput } from "./schemas";

const WORK_ITEMS: WorkItem[] = [
  { id: "w1", title: "자료 조사", detail: "", effort: "M", dependsOn: [] },
  { id: "w2", title: "보고서 초안", detail: "", effort: "L", dependsOn: ["w1"] },
  { id: "w3", title: "발표 자료", detail: "", effort: "M", dependsOn: ["w2"] },
  { id: "w4", title: "최종 검토", detail: "", effort: "S", dependsOn: ["w2"] },
];

const CONTEXT: AgreementCheckContext = {
  memberNames: ["민지", "도윤", "하은", "지호"],
  workItems: WORK_ITEMS,
  today: "2026-12-13",
  deadline: "2027-01-03",
  locked: new Map(),
  needsChanges: false,
  privateTexts: [],
};

function validOutput(): AgreementOutput {
  return {
    preamble: "모두의 이야기를 바탕으로 만든 합의안이에요.",
    assignments: [
      { workItemId: "w1", ownerName: "도윤", due: "2026-12-18", reason: "평일 밤에 시간이 되고 자료 찾는 일을 할 수 있다고 해서요." },
      { workItemId: "w2", ownerName: "민지", due: "2026-12-24", reason: "글쓰기를 잘하고 초안을 맡고 싶다고 해서요." },
      { workItemId: "w3", ownerName: "하은", due: "2026-12-29", reason: "발표 자료 디자인을 하고 싶다고 해서요." },
      { workItemId: "w4", ownerName: "지호", due: "2027-01-02", reason: "마감 주에 시간이 된다고 해서요." },
    ],
    rules: ["단톡 질문에는 24시간 안에 답해요.", "회의는 평일 밤에 잡아요.", "내용은 발표 사흘 전까지 넘겨요."],
    fallbacks: ["기한을 못 지킬 것 같으면 하루 전까지 단톡에 말해요."],
  };
}

function withAssignment(index: number, patch: Partial<AgreementOutput["assignments"][number]>): AgreementOutput {
  const output = validOutput();
  return {
    ...output,
    assignments: output.assignments.map((assignment, position) =>
      position === index ? { ...assignment, ...patch } : assignment,
    ),
  };
}

describe("checkAgreement", () => {
  test("규칙을 모두 지킨 합의안은 통과한다", () => {
    expect(checkAgreement(validOutput(), CONTEXT, false)).toBeNull();
  });

  test("배정 이유에 다른 팀원 이름이 나오면 막는다 (다른 사람이 한 말을 근거로 쓴 흔적)", () => {
    const leaked = withAssignment(0, { reason: "민지가 답이 늦다고 해서 범위가 분명한 일을 줬어요." });
    expect(checkAgreement(leaked, CONTEXT, true)).toContain("담당자가 아닌 팀원 이름");
  });

  test("룰과 조항에 사람 이름이 있으면 막는다", () => {
    const output = { ...validOutput(), rules: ["도윤은 단톡에 24시간 안에 답해요.", "회의는 평일 밤에 잡아요.", "내용은 사흘 전에 넘겨요."] };
    expect(checkAgreement(output, CONTEXT, true)).toContain("사람 이름");
  });

  test("비난하는 단어가 있으면 막는다", () => {
    const output = { ...validOutput(), fallbacks: ["잠수 타면 기여도에 반영해요."] };
    expect(checkAgreement(output, CONTEXT, true)).toContain("잠수");
  });

  test("빠진 작업, 없는 팀원, 마감을 넘는 기한을 잡아낸다", () => {
    const missing = { ...validOutput(), assignments: validOutput().assignments.slice(1) };
    expect(checkAgreement(missing, CONTEXT, true)).toContain("담당자가 없어요");
    expect(checkAgreement(withAssignment(0, { ownerName: "철수" }), CONTEXT, true)).toContain("팀원 목록에 없어요");
    expect(checkAgreement(withAssignment(3, { due: "2027-01-05" }), CONTEXT, true)).toContain("최종 마감");
    expect(checkAgreement(withAssignment(0, { due: "2026-12-01" }), CONTEXT, true)).toContain("오늘");
  });

  test("먼저 끝나야 하는 작업보다 기한이 빠르면 막는다", () => {
    expect(checkAgreement(withAssignment(1, { due: "2026-12-15" }), CONTEXT, true)).toContain("기한이 빨라요");
  });

  test("작업이 한 사람에게 몰리면 다시 쓰게 하되, 마지막 시도에서는 넘어간다", () => {
    const output = validOutput();
    const piled = { ...output, assignments: output.assignments.map((assignment) => ({ ...assignment, ownerName: "민지" })) };
    expect(checkAgreement(piled, CONTEXT, false)).toContain("하나도 맡지 않은");
    expect(checkAgreement(piled, CONTEXT, true)).toBeNull();
  });

  test("이미 끝난 작업은 AI가 무엇을 냈든 실제 기록으로 보고, 날짜 검사를 하지 않는다", () => {
    const locked = new Map([["w1", { ownerName: "도윤", due: "2026-12-18" }]]);
    const context = { ...CONTEXT, today: "2026-12-20", locked };
    expect(checkAgreement(validOutput(), context, true)).toBeNull();
    // AI가 끝난 작업의 담당자를 없는 사람으로 바꿔 내도 기록이 우선한다
    expect(checkAgreement(withAssignment(0, { ownerName: "철수", due: "1999-01-01" }), context, true)).toBeNull();
  });

  test("마감이 이미 지난 방에서도 남은 일을 다시 나눌 수 있다", () => {
    const context = { ...CONTEXT, today: "2027-01-05", locked: new Map([["w1", { ownerName: "도윤", due: "2026-12-18" }]]) };
    const output = {
      ...validOutput(),
      assignments: validOutput().assignments.map((assignment, index) => ({ ...assignment, due: `2027-01-0${6 + index}` })),
    };
    expect(checkAgreement(output, context, true)).toBeNull();
  });

  test("이름이 흔한 낱말과 같아도 멀쩡한 글을 끝까지 막지 않는다", () => {
    const context = { ...CONTEXT, memberNames: ["수정", "도윤", "하은", "지호"] };
    const base = validOutput();
    const output = {
      ...base,
      assignments: base.assignments.map((assignment) => (assignment.ownerName === "민지" ? { ...assignment, ownerName: "수정" } : assignment)),
      fallbacks: ["기한을 못 지킬 것 같으면 재점검을 열어 계획을 수정해요."],
    };
    // 첫 시도에서는 다시 쓰게 하지만, 마지막 시도에서는 사람을 가리키는 꼴이 아니므로 통과한다
    expect(checkAgreement(output, context, false)).toContain("사람 이름");
    expect(checkAgreement(output, context, true)).toBeNull();
    // 사람을 가리키면 마지막 시도에서도 막는다
    const named = { ...output, fallbacks: ["수정 님이 기한을 넘기면 재점검을 열어요."] };
    expect(checkAgreement(named, context, true)).toContain("사람 이름");
  });

  test("누군가 비공개로 한 말을 그대로 옮기면 막는다", () => {
    const secret = "단톡에 질문을 올려도 며칠씩 답이 없을 때가 있어서 일정을 잡기 어려웠어요";
    const context = { ...CONTEXT, privateTexts: [{ owner: "민지", text: secret }] };
    const copiedRule = { ...validOutput(), rules: [`${secret}.`, "회의는 평일 밤에 잡아요.", "내용은 사흘 전에 넘겨요."] };
    expect(checkAgreement(copiedRule, context, true)).toContain("그대로 옮겼어요");
    // 다른 사람의 말을 내 배정 이유로 옮겨도 막는다. 본인의 말은 본인 이유에 쓸 수 있다
    expect(checkAgreement(withAssignment(0, { reason: secret }), context, true)).toContain("다른 팀원이 비공개로 한 말");
    expect(checkAgreement(withAssignment(1, { reason: secret }), context, true)).toBeNull();
    // 뜻만 옮긴 룰은 통과한다
    expect(checkAgreement(validOutput(), context, false)).toBeNull();
  });

  test("수정안에는 바뀐 점이 있어야 한다", () => {
    const context = { ...CONTEXT, needsChanges: true };
    expect(checkAgreement(validOutput(), context, true)).toContain("changes");
    expect(checkAgreement({ ...validOutput(), changes: ["기한을 옮겼어요."] }, context, true)).toBeNull();
  });
});

describe("longestCommonRun", () => {
  test("띄어쓰기와 문장부호를 빼고 그대로 이어지는 가장 긴 구간을 센다", () => {
    expect(longestCommonRun("평일 밤에 시간이 돼요.", "평일밤에 시간이 된다고 해서요")).toBe(7);
    expect(longestCommonRun("", "아무 글")).toBe(0);
  });
});

describe("checkTranslated", () => {
  test("사람 이름이나 비난하는 단어가 있으면 막는다", () => {
    const names = ["민지", "도윤"];
    expect(checkTranslated("'자료 조사' 작업이 기한에서 이틀 지났어요. 목요일까지 공유해 주면 좋겠어요.", names, false)).toBeNull();
    expect(checkTranslated("도윤이 자료 조사를 안 했어요.", names, false)).toContain("사람 이름");
    expect(checkTranslated("도윤 님이 자료 조사를 안 했어요.", names, true)).toContain("사람 이름");
    expect(checkTranslated("도윤이 자료 조사를 안 했어요.", names, true)).toContain("사람 이름");
    expect(checkTranslated("무책임하게 넘기지 말아 주세요.", names, true)).toContain("무책임");
  });
});
