/**
 * 브라우저에서 쓰는 API 호출 모음. 화면은 fetch 를 직접 부르지 않고 여기 함수만 쓴다.
 * 실패하면 ApiError 를 던진다. message 는 사용자에게 그대로 보여 줄 수 있는 해요체 문장이다.
 */
import type {
  AnalysisResult,
  ApiResult,
  CreateRoomInput,
  Decision,
  RoomResponse,
  RoomView,
  SummaryField,
  VentChoice,
} from "./view-types";

export class ApiError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.code = code;
  }
}

const NETWORK_MESSAGE = "연결이 잠시 끊겼어요. 인터넷을 확인하고 다시 시도해 주세요.";
const UNKNOWN_MESSAGE = "문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요.";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, credentials: "same-origin", cache: "no-store" });
  } catch {
    throw new ApiError("network", NETWORK_MESSAGE);
  }

  let body: ApiResult<T>;
  try {
    body = (await response.json()) as ApiResult<T>;
  } catch {
    throw new ApiError("bad_response", UNKNOWN_MESSAGE);
  }

  if (!body.success) {
    throw new ApiError(body.error.code, body.error.message || UNKNOWN_MESSAGE);
  }
  return body.data;
}

function post<T>(path: string, payload?: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
}

const room = (code: string): string => `/api/rooms/${encodeURIComponent(code)}`;

/** 화면에 보여 줄 오류 문장 */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : UNKNOWN_MESSAGE;
}

// ── 방 만들기 ────────────────────────────────────────────────

/** 과제 안내문(텍스트 또는 PDF)에서 산출물과 작업 목록을 뽑는다 */
export function analyzeBrief(input: {
  name: string;
  deadline: string;
  text?: string;
  file?: File;
}): Promise<AnalysisResult> {
  const form = new FormData();
  form.set("name", input.name);
  form.set("deadline", input.deadline);
  if (input.text) form.set("text", input.text);
  if (input.file) form.set("file", input.file);
  return request<AnalysisResult>("/api/analyze", { method: "POST", body: form });
}

export function createRoom(input: CreateRoomInput): Promise<{ code: string }> {
  return post<{ code: string }>("/api/rooms", input);
}

/** 예시 방을 새로 복제하고 방문자를 네 번째 팀원으로 바로 입장시킨다 */
export function createDemo(): Promise<{ code: string }> {
  return post<{ code: string }>("/api/demo");
}

// ── 방 ──────────────────────────────────────────────────────

export function getRoom(code: string): Promise<RoomResponse> {
  return request<RoomResponse>(room(code));
}

/** 처음이면 비밀번호를 정하고, 다시 올 때는 확인한다 */
export function joinRoom(code: string, memberId: string, pin: string): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/join`, { memberId, pin });
}

// ── 이야기하기 (첫 이야기·재점검 공통) ──────────────────────────

/** 이번 라운드의 내 대화를 시작한다. AI의 첫 질문이 turns 에 담겨 온다 */
export function talkStart(code: string): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/talk`, { action: "start" });
}

/** 답을 보낸다. 다음 질문이 오거나, 마지막이면 summary 가 채워져 온다 */
export function talkAnswer(code: string, text: string): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/talk`, { action: "answer", text });
}

/** 정리된 내용을 (고쳤다면 고친 대로) 확인하고 제출한다 */
export function talkSubmit(code: string, summary: SummaryField[]): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/talk`, { action: "submit", summary });
}

// ── 합의안 ───────────────────────────────────────────────────

/**
 * 합의안 생성/수정 반영을 실행한다. step 이 "generating" 일 때 부른다.
 * 누가 이미 돌리고 있으면 아무 일도 하지 않고 현재 상태를 돌려준다. 오래 걸린다(수십 초).
 */
export function runAgreementJob(code: string): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/agreement/generate`);
}

/** 동의하거나 수정을 요청한다. 수정 요청 내용(note)은 AI에게만 전달된다 */
export function respondAgreement(code: string, decision: Decision, note?: string): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/agreement/respond`, { decision, note: note ?? "" });
}

// ── 작업 보드 ─────────────────────────────────────────────────

export function setTaskDone(code: string, taskId: string, done: boolean): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/tasks`, { taskId, done });
}

// ── 털어놓기 ──────────────────────────────────────────────────

/** 날것 그대로 쓴 글을 보낸다. 공감·사실 정리·번역된 요청 문장이 vent 에 담겨 온다 */
export function ventWrite(code: string, text: string): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/vent`, { action: "write", text });
}

/** 네 가지 중 하나를 고른다: 털고 끝내기 / 팀에 보내기 / 룰 적용 제안 / 재점검 열기 */
export function ventChoose(code: string, ventId: string, choice: VentChoice): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/vent`, { action: "choose", ventId, choice });
}

// ── 재점검 ────────────────────────────────────────────────────

export function openRecheck(code: string): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/recheck`);
}

// ── 데모 전용 ─────────────────────────────────────────────────

export type DemoAction =
  | { action: "switch"; memberId: string }
  | { action: "approve-others" }
  | { action: "skip-week" };

export function demoAction(code: string, payload: DemoAction): Promise<RoomView> {
  return post<RoomView>(`${room(code)}/demo`, payload);
}
