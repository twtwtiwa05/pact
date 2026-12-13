/**
 * 서버에 저장되는 도메인 타입.
 *
 * 방(Room) 하나가 문서 하나다. 팀원·대화·합의안·동의·작업·팀 소식이 모두 이 문서 안에 들어간다.
 * 이 타입은 서버 전용이다. 화면으로 나가는 모양은 view-types.ts 에 따로 있고,
 * 변환은 view.ts 의 buildRoomView 한 곳에서만 한다(비공개 원칙의 관문).
 */

export type RoomStatus = "collecting" | "reviewing" | "active" | "rechecking";
export type TalkKind = "intro" | "recheck";
export type Effort = "S" | "M" | "L";
export type Decision = "agree" | "revise";
export type VentChoice = "keep" | "send" | "rule" | "recheck";
export type TeamMessageKind = "request" | "rule" | "recheck" | "system";
export type JobKind = "agreement" | "revision" | "recheck";
export type AgreementStatus = "draft" | "confirmed" | "superseded";

/** 과제에서 뽑은 작업 하나 */
export interface WorkItem {
  id: string;
  title: string;
  /** 무엇을 만드는 작업인지 한 줄 */
  detail: string;
  /** 예상 분량 */
  effort: Effort;
  /** 먼저 끝나야 하는 작업 id */
  dependsOn: string[];
}

export interface Member {
  id: string;
  name: string;
  email: string;
  isOwner: boolean;
  pinSalt: string | null;
  pinHash: string | null;
  /** 세션 토큰의 SHA-256. 원문 토큰은 쿠키에만 있다 */
  sessionHashes: string[];
  failedPins: number;
  /** 지금까지 잠긴 횟수. 잠길 때마다 잠금 시간이 길어진다 */
  lockCount: number;
  lockedUntil: string | null;
}

export interface Turn {
  role: "ai" | "me";
  text: string;
  at: string;
}

/** AI가 정리한 요약의 한 항목. 본인이 확인하고 고칠 수 있다 */
export interface SummaryField {
  key: string;
  label: string;
  value: string;
}

/** 이야기하기(첫 이야기 또는 재점검). 원문과 요약은 본인과 서버의 AI 호출만 읽는다 */
export interface Conversation {
  id: string;
  memberId: string;
  round: number;
  kind: TalkKind;
  turns: Turn[];
  summary: SummaryField[] | null;
  done: boolean;
  doneAt: string | null;
}

/** 털어놓기. raw 는 어떤 경우에도 본인 밖으로 나가지 않는다 */
export interface Vent {
  id: string;
  memberId: string;
  raw: string;
  empathy: string;
  facts: string[];
  translated: string;
  /** 적용을 제안할 수 있는 기존 합의안 조항 (없으면 null) */
  ruleClause: string | null;
  ruleMessage: string | null;
  choice: VentChoice | null;
  createdAt: string;
  chosenAt: string | null;
}

export interface Assignment {
  workItemId: string;
  title: string;
  ownerId: string;
  /** YYYY-MM-DD */
  due: string;
  /** 그렇게 배정한 이유 한 줄. 담당자 본인이 말한 시간과 선호만 근거로 쓴다 */
  reason: string;
}

export interface Agreement {
  id: string;
  round: number;
  revision: number;
  status: AgreementStatus;
  /** 합의안 머리말 한두 문장 */
  preamble: string;
  assignments: Assignment[];
  rules: string[];
  fallbacks: string[];
  /** 이전 안에서 바뀐 점 (수정안·재점검안일 때) */
  changes: string[];
  createdAt: string;
  confirmedAt: string | null;
}

export interface Approval {
  agreementId: string;
  memberId: string;
  decision: Decision;
  /** 수정 요청 내용. AI에게만 전달한다 */
  note: string;
  at: string;
}

export interface Task {
  /** workItem id 와 같다. 재점검으로 담당·기한이 바뀌어도 유지된다 */
  id: string;
  title: string;
  ownerId: string;
  due: string;
  reason: string;
  doneAt: string | null;
}

export interface TeamMessage {
  id: string;
  kind: TeamMessageKind;
  body: string;
  at: string;
}

export interface Job {
  kind: JobKind;
  status: "running" | "failed";
  startedAt: string;
  error: string | null;
}

export interface DemoState {
  /** 방문자가 맡는 팀원 */
  visitorId: string;
  /** "일주일 뒤로"를 눌렀을 때 기한을 넘기는 팀원 */
  lateMemberId: string;
  /** 데모용 시간 이동(일) */
  offsetDays: number;
  skipped: boolean;
}

export interface Room {
  code: string;
  version: number;
  name: string;
  /** YYYY-MM-DD */
  deadline: string;
  brief: string;
  deliverables: string[];
  workItems: WorkItem[];
  status: RoomStatus;
  round: number;
  members: Member[];
  conversations: Conversation[];
  vents: Vent[];
  agreements: Agreement[];
  approvals: Approval[];
  tasks: Task[];
  messages: TeamMessage[];
  job: Job | null;
  demo: DemoState | null;
  aiCalls: number;
  createdAt: string;
  updatedAt: string;
}
