/**
 * 데모 체험 모드의 예시 방.
 *
 * 과제 하나와 팀원 네 명. 세 명(민지·도윤·하은)은 이야기를 이미 마친 상태이고,
 * 방문자는 네 번째 팀원(지호)으로 들어간다. 세 사람의 사정은 일부러 엇갈리게 만들었다:
 *  - 민지: 답장이 늦는 팀원에게 불만이 있다
 *  - 도윤: 주말 알바로 평일 밤에만 시간이 되고, 무엇을 해야 할지 몰라 가만히 있었다
 *  - 하은: 디자인은 좋아하지만 발표는 피하고 싶다
 *
 * 여기 있는 것은 "세 사람이 이미 한 말"뿐이다. 합의안·털어놓기·재점검의 AI 응답은
 * 방문자의 답과 함께 매번 실제로 모델을 불러 만든다.
 */
import { DEMO_DEADLINE_DAYS } from "@/lib/config";
import { addDays, formatDate, toKstDate } from "@/lib/format";
import type { Conversation, Room, Turn, WorkItem } from "@/lib/types";
import { newId, newRoomCode } from "../ids";
import { newMember } from "../room/create";
import { toSummaryFields } from "../room/talk-rules";

const ROOM_NAME = "소비자행동론 팀 프로젝트";
const BRIEF = [
  "[소비자행동론 팀 프로젝트 안내]",
  "주제: 학교 앞 상권의 가게 한 곳을 골라 리브랜딩 제안서를 작성한다.",
  "1. 대상 가게의 현재 고객과 문제를 조사한다. 선행 사례를 2개 이상 참고한다.",
  "2. 재학생 대상 설문 조사를 실시하고 결과를 분석한다.",
  "3. 조사 결과를 바탕으로 리브랜딩 방향을 제안한다.",
  "제출물: 제안 보고서(A4 10쪽 이내), 발표 자료, 설문 결과 부록.",
  "발표: 팀당 15분 발표와 5분 질의응답. 발표자는 팀에서 정한다.",
  "평가: 보고서 50%, 발표 30%, 팀 기여도 평가 20%.",
].join("\n");

const DELIVERABLES = ["제안 보고서 A4 10쪽 이내", "발표 자료와 15분 발표", "설문 결과 부록"];

const WORK_ITEMS: WorkItem[] = [
  { id: "w1", title: "선행 사례·자료 조사", detail: "대상 가게의 현황과 선행 사례 2개 이상을 찾아 정리해요.", effort: "M", dependsOn: [] },
  { id: "w2", title: "설문 설계와 배포", detail: "설문 문항을 만들고 재학생에게 돌려 응답을 모아요.", effort: "M", dependsOn: [] },
  { id: "w3", title: "설문 결과 분석", detail: "모인 응답을 정리하고 표와 그래프로 만들어요.", effort: "M", dependsOn: ["w2"] },
  { id: "w4", title: "보고서 초안 작성", detail: "조사와 분석을 바탕으로 보고서 본문을 처음부터 끝까지 써요.", effort: "L", dependsOn: ["w1", "w3"] },
  { id: "w5", title: "발표 자료 디자인", detail: "보고서 내용을 발표용 슬라이드로 만들어요.", effort: "M", dependsOn: ["w4"] },
  { id: "w6", title: "발표와 질의응답 준비", detail: "15분 발표를 연습하고 예상 질문에 대한 답을 준비해요.", effort: "M", dependsOn: ["w5"] },
  { id: "w7", title: "최종 검토와 제출", detail: "보고서·발표 자료·부록을 마지막으로 확인하고 제출해요.", effort: "S", dependsOn: ["w4", "w5"] },
];

interface Persona {
  name: string;
  email: string;
  /** [AI 질문, 답] 네 쌍 */
  exchanges: (dates: SeedDates) => [string, string][];
  summary: (dates: SeedDates) => Record<string, string>;
}

interface SeedDates {
  deadline: string;
  examStart: string;
  examEnd: string;
}

const CLOSING = (name: string): string => `고마워요, ${name} 님. 말씀해 주신 내용을 정리했어요. 맞는지 확인해 주세요.`;
const SAFE_ASK =
  "이번에는 조금 말하기 어려운 질문이에요. 여기 쓴 말은 그대로 전달되지 않고, 누가 말했는지 드러나지 않게 팀 전체의 룰로 바뀌어요. 지금까지 팀에서 불편했던 점이나 다른 팀원에게 바라는 점이 있나요?";

const PERSONAS: Persona[] = [
  {
    name: "민지",
    email: "minji@example.com",
    exchanges: (dates) => [
      [
        `안녕하세요, 민지 님. '${ROOM_NAME}' 마감이 ${formatDate(dates.deadline)}이에요. 그때까지 주로 언제 시간이 되고, 언제는 어려운지 알려 주세요.`,
        `평일은 오후 3시 이후로 다 괜찮고 주말도 돼요. 근데 ${formatDate(dates.examStart)}이랑 ${formatDate(dates.examEnd)}은 다른 과목 시험이라 그때는 빼 주세요.`,
      ],
      [
        "시험이 있는 이틀은 비워 둘게요. 작업 목록 가운데 보고서 초안이나 자료 조사처럼 잘하거나 해 보고 싶은 것이 있나요? 반대로 피하고 싶은 것도 알려 주세요.",
        "글 쓰는 건 자신 있어서 보고서 초안은 제가 하고 싶어요. 일정 챙기는 것도 잘해요. 디자인은 진짜 못해서 PPT는 피하고 싶어요.",
      ],
      [
        `보고서와 일정 쪽이 잘 맞으시네요. ${SAFE_ASK}`,
        "솔직히 단톡에 뭐 물어보면 며칠씩 답이 없는 사람이 있어요. 읽고도 답을 안 하니까 일정을 못 잡겠고 저만 애타는 느낌이에요. 읽었으면 짧게라도 답해 줬으면 좋겠어요.",
      ],
      [
        "답이 없으면 일정을 잡기 어렵고 혼자 애쓰는 기분이 들 수 있어요. 마지막으로, 맡은 일 말고 더 할 수 있는 것이 있다면 알려 주세요.",
        "최종 검토랑 제출은 제가 챙길 수 있어요.",
      ],
    ],
    summary: (dates) => ({
      availability: `평일 오후 3시 이후와 주말에 시간이 돼요. ${formatDate(dates.examStart)}과 ${formatDate(dates.examEnd)}은 다른 과목 시험이라 어려워요.`,
      wants: "글쓰기와 일정 정리를 잘해요. 보고서 초안을 맡고 싶어요.",
      avoids: "디자인에는 자신이 없어서 발표 자료 만들기는 피하고 싶어요.",
      concerns: "단톡에 질문을 올려도 며칠씩 답이 없을 때가 있어서 일정을 잡기 어려웠어요. 읽었으면 짧게라도 답해 주면 좋겠어요.",
      canDoMore: "최종 검토와 제출은 제가 챙길 수 있어요.",
    }),
  },
  {
    name: "도윤",
    email: "doyun@example.com",
    exchanges: (dates) => [
      [
        `안녕하세요, 도윤 님. '${ROOM_NAME}' 마감이 ${formatDate(dates.deadline)}이에요. 그때까지 주로 언제 시간이 되고, 언제는 어려운지 알려 주세요.`,
        "주말은 토일 둘 다 종일 알바라서 안 돼요. 평일은 수업 끝나고 밤 9시 넘어서는 괜찮아요.",
      ],
      [
        "평일 밤에 시간이 되시는군요. 작업 목록 가운데 자료 조사나 설문처럼 해 볼 만한 것이 있나요? 피하고 싶은 것도 알려 주세요.",
        "자료 찾는 건 할 수 있어요. 범위만 정해 주면 맡은 건 끝까지 해요. 앞에 나가서 발표하는 건 좀 부담스러워요.",
      ],
      [
        `범위가 분명하면 끝까지 하시는 편이네요. ${SAFE_ASK}`,
        "사실 뭘 해야 하는지 정해진 게 없어서 그냥 가만히 있었거든요. 근데 그게 안 하는 걸로 보였을까 봐 좀 걱정돼요. 처음에 누가 뭘 언제까지 하는지 딱 정했으면 좋겠어요. 그리고 회의를 주말 낮에 잡으면 저는 못 가요.",
      ],
      [
        "할 일이 정해지지 않으면 움직이기 어렵죠. 마지막으로, 맡은 일 말고 더 할 수 있는 것이 있다면 알려 주세요.",
        "평일 밤에 할 수 있는 거면 설문 돌리는 것도 도울 수 있어요.",
      ],
    ],
    summary: () => ({
      availability: "주말에는 종일 일정이 있어서 어려워요. 평일 밤 9시 이후에 시간이 돼요.",
      wants: "자료 찾는 일은 할 수 있어요. 범위가 정해지면 맡은 일은 끝까지 해요.",
      avoids: "앞에 나가서 발표하는 것은 부담스러워요.",
      concerns: "무엇을 해야 하는지 정해진 것이 없어서 가만히 있었어요. 처음에 누가 무엇을 언제까지 하는지 분명히 정하면 좋겠어요. 회의는 주말 낮을 피해 주면 좋겠어요.",
      canDoMore: "평일 밤에 할 수 있는 일이라면 설문 배포도 도울 수 있어요.",
    }),
  },
  {
    name: "하은",
    email: "haeun@example.com",
    exchanges: (dates) => [
      [
        `안녕하세요, 하은 님. '${ROOM_NAME}' 마감이 ${formatDate(dates.deadline)}이에요. 그때까지 주로 언제 시간이 되고, 언제는 어려운지 알려 주세요.`,
        "화요일 목요일 오후랑 주말 오전에 시간 돼요. 월수금은 수업이 꽉 차 있어요.",
      ],
      [
        "화·목 오후와 주말 오전이군요. 작업 목록 가운데 발표 자료 디자인이나 보고서처럼 잘하거나 해 보고 싶은 것이 있나요? 피하고 싶은 것도요.",
        "PPT 만드는 거 좋아하고 잘해요. 발표 자료는 제가 만들고 싶어요. 근데 발표는 진짜 못 하겠어요. 사람들 앞에 서면 너무 떨어요.",
      ],
      [
        `디자인은 맡고 싶고 발표는 피하고 싶으시군요. ${SAFE_ASK}`,
        "디자인 맡으면 맨날 내용이 마감 전날 밤에 넘어와서 밤새워요. 이번엔 내용을 발표 사흘 전까지는 넘겨줬으면 좋겠어요.",
      ],
      [
        "내용이 늦게 오면 혼자 밤을 새우게 되죠. 마지막으로, 맡은 일 말고 더 할 수 있는 것이 있다면 알려 주세요.",
        "설문지 디자인이나 보고서에 들어갈 표, 그림 정리는 도울 수 있어요.",
      ],
    ],
    summary: () => ({
      availability: "화요일·목요일 오후와 주말 오전에 시간이 돼요. 월·수·금은 수업이 많아 어려워요.",
      wants: "발표 자료 디자인을 좋아하고 잘해요. 발표 자료는 제가 만들고 싶어요.",
      avoids: "사람들 앞에서 발표하는 것은 꼭 피하고 싶어요.",
      concerns: "디자인을 맡으면 내용이 마감 직전에 넘어와서 밤을 새운 적이 많아요. 내용은 발표 사흘 전까지 넘겨주면 좋겠어요.",
      canDoMore: "설문지 디자인이나 보고서의 표·그림 정리는 도울 수 있어요.",
    }),
  },
];

const VISITOR = { name: "지호", email: "jiho@example.com" };

function toTurns(exchanges: [string, string][], closing: string, at: string): Turn[] {
  const turns = exchanges.flatMap(([question, answer]): Turn[] => [
    { role: "ai", text: question, at },
    { role: "me", text: answer, at },
  ]);
  return [...turns, { role: "ai", text: closing, at }];
}

/** 방문자마다 새로 복제되는 예시 방. 방문자 팀원의 id 를 함께 돌려준다 */
export function buildDemoRoom(): { room: Room; visitorId: string } {
  const now = new Date();
  const today = toKstDate(now);
  const dates: SeedDates = {
    deadline: addDays(today, DEMO_DEADLINE_DAYS),
    examStart: addDays(today, 9),
    examEnd: addDays(today, 10),
  };
  const at = now.toISOString();

  const seeded = PERSONAS.map((persona, index) => ({ persona, member: newMember(persona.name, persona.email, index === 0) }));
  const visitor = newMember(VISITOR.name, VISITOR.email, false);

  const conversations: Conversation[] = seeded.map(({ persona, member }) => ({
    id: newId("talk"),
    memberId: member.id,
    round: 1,
    kind: "intro",
    turns: toTurns(persona.exchanges(dates), CLOSING(persona.name), at),
    summary: toSummaryFields("intro", persona.summary(dates)),
    done: true,
    doneAt: at,
  }));

  const lateMember = seeded.find(({ persona }) => persona.name === "도윤")?.member ?? seeded[1].member;

  const room: Room = {
    code: newRoomCode(),
    version: 1,
    name: ROOM_NAME,
    deadline: dates.deadline,
    brief: BRIEF,
    deliverables: DELIVERABLES,
    workItems: WORK_ITEMS,
    status: "collecting",
    round: 1,
    members: [...seeded.map(({ member }) => member), visitor],
    conversations,
    vents: [],
    agreements: [],
    approvals: [],
    tasks: [],
    messages: [],
    job: null,
    demo: { visitorId: visitor.id, lateMemberId: lateMember.id, offsetDays: 0, skipped: false },
    aiCalls: 0,
    createdAt: at,
    updatedAt: at,
  };
  return { room, visitorId: visitor.id };
}
