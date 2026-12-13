/**
 * 화면(브라우저)으로 나가는 타입. 서버 코드에 의존하지 않는다.
 *
 * 여기에 없는 것은 화면으로 나가지 않는다. 특히 다른 팀원의 대화 원문·요약·수정 요청 내용·
 * 털어놓기 원문은 이 타입 어디에도 자리가 없다.
 */
import type {
  Decision,
  Effort,
  JobKind,
  RoomStatus,
  SummaryField,
  TalkKind,
  TeamMessageKind,
  Turn,
  VentChoice,
} from "./types";

export type { Decision, Effort, JobKind, RoomStatus, SummaryField, TalkKind, TeamMessageKind, Turn, VentChoice };

/**
 * 지금 방이 어느 걸음에 있는지.
 * - talk: 각자 이야기하는 중 (첫 이야기 또는 재점검)
 * - generating: 전원이 마쳐 합의안을 만드는 중이거나, 수정 요청을 반영하는 중
 * - review: 합의안 초안을 보고 동의/수정 요청을 누르는 중
 * - active: 확정된 합의안으로 진행 중 (작업 보드)
 */
export type Step = "talk" | "generating" | "review" | "active";

export interface MemberView {
  id: string;
  name: string;
  isOwner: boolean;
  isMe: boolean;
  /** 비밀번호를 정하고 입장한 적이 있는지 */
  joined: boolean;
  /** 이번 라운드 이야기를 제출했는지 */
  talkDone: boolean;
  /** 지금 검토 중인 초안에 대한 응답. 초안이 없거나 아직 안 눌렀으면 null */
  decision: Decision | null;
}

/** 내 이야기하기 상태. 다른 사람의 것은 절대 오지 않는다 */
export interface TalkView {
  kind: TalkKind;
  round: number;
  turns: Turn[];
  /** 내가 답한 횟수 */
  answered: number;
  /** 이 대화에서 답할 수 있는 최대 횟수 */
  maxTurns: number;
  /** AI가 정리한 내용. 값이 있고 done 이 false 면 "확인하고 제출" 단계다 */
  summary: SummaryField[] | null;
  done: boolean;
}

export interface WorkItemView {
  id: string;
  title: string;
  detail: string;
  effort: Effort;
}

export interface AssignmentView {
  workItemId: string;
  title: string;
  ownerId: string;
  ownerName: string;
  due: string;
  reason: string;
  mine: boolean;
}

export interface ApprovalView {
  memberId: string;
  name: string;
  decision: Decision | null;
  at: string | null;
}

export interface AgreementView {
  id: string;
  round: number;
  revision: number;
  status: "draft" | "confirmed";
  preamble: string;
  assignments: AssignmentView[];
  rules: string[];
  fallbacks: string[];
  /** 이전 안에서 바뀐 점. 첫 안이면 빈 배열 */
  changes: string[];
  createdAt: string;
  confirmedAt: string | null;
  /** 서명란. 팀원 순서대로 */
  approvals: ApprovalView[];
  myDecision: Decision | null;
  agreedCount: number;
}

export interface TaskView {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  due: string;
  reason: string;
  doneAt: string | null;
  /** 기한이 지났는데 끝나지 않았는지 */
  overdue: boolean;
  overdueDays: number;
  /** 기한까지 남은 날. 지났으면 음수 */
  daysLeft: number;
  mine: boolean;
}

export interface TeamMessageView {
  id: string;
  kind: TeamMessageKind;
  body: string;
  at: string;
}

/** 내 털어놓기. raw(원문)는 본인에게만 돌아온다 */
export interface VentView {
  id: string;
  raw: string;
  empathy: string;
  facts: string[];
  translated: string;
  /** 적용을 제안할 수 있는 합의안 조항. 없으면 null */
  ruleClause: string | null;
  ruleMessage: string | null;
  choice: VentChoice | null;
  createdAt: string;
}

export interface JobView {
  kind: JobKind;
  status: "running" | "failed";
  error: string | null;
}

/** 데모 방에서만 온다. 화면 아래 "데모용" 띠가 쓴다 */
export interface DemoView {
  /** 방문자가 원래 맡은 팀원 id */
  visitorId: string;
  /** 지금 다른 팀원 시점으로 보고 있는지 */
  viewingAsOther: boolean;
  /** "나머지 팀원 동의 처리"를 누를 수 있는지 */
  canApproveOthers: boolean;
  /** "일주일 뒤로"를 누를 수 있는지 */
  canSkipWeek: boolean;
  /** 이미 시간을 넘겼는지 */
  skipped: boolean;
}

export interface RoomView {
  joined: true;
  code: string;
  name: string;
  /** 최종 마감 YYYY-MM-DD */
  deadline: string;
  /** 서버 기준 오늘 YYYY-MM-DD (KST). 데모에서는 시간 이동이 반영된다 */
  today: string;
  /** 최종 마감까지 남은 날 */
  daysLeft: number;
  deliverables: string[];
  workItems: WorkItemView[];
  status: RoomStatus;
  /** 1 = 첫 합의, 2 이상 = 재점검 */
  round: number;
  step: Step;
  isDemo: boolean;
  me: MemberView;
  members: MemberView[];
  talkDoneCount: number;
  /** 이번 라운드의 내 이야기. 아직 시작하지 않았으면 null */
  talk: TalkView | null;
  /** 검토 중인 초안이 있으면 그것, 없으면 확정본, 둘 다 없으면 null */
  agreement: AgreementView | null;
  /** 확정된 합의안의 작업. 재점검 중에도 기존 작업이 보인다 */
  tasks: TaskView[];
  overdueCount: number;
  messages: TeamMessageView[];
  /** 내 가장 최근 털어놓기 */
  vent: VentView | null;
  job: JobView | null;
  demo: DemoView | null;
  /** 메일 알림이 설정돼 있는지. false 면 복사 버튼만 안내한다 */
  mailEnabled: boolean;
}

/** 아직 입장하지 않은 사람에게 보이는 최소 정보 */
export interface LobbyView {
  joined: false;
  code: string;
  name: string;
  deadline: string;
  isDemo: boolean;
  members: { id: string; name: string; joined: boolean }[];
}

export type RoomResponse = RoomView | LobbyView;

/** 과제 분석 결과 (방 만들기에서 방장이 확인하고 고친다) */
export interface AnalysisResult {
  deliverables: string[];
  workItems: { title: string; detail: string; effort: Effort; dependsOn: number[] }[];
}

export interface CreateRoomInput {
  name: string;
  deadline: string;
  brief: string;
  deliverables: string[];
  workItems: { title: string; detail: string; effort: Effort; dependsOn: number[] }[];
  /** 첫 번째가 방장 */
  members: { name: string; email: string }[];
}

/** 모든 API 응답의 겉모양 */
export type ApiResult<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string } };
