/**
 * 서비스 전역 설정. 서비스 이름은 여기 한 곳에서만 정의한다.
 * 이름을 바꿀 때는 SERVICE_NAME 만 고치면 화면·메일·문구에 모두 반영된다.
 */
export const SERVICE_NAME = "PACT";
/** 이름 풀이. pact(협약)를 우리말로 읽으면 팩트(사실)다 */
export const SERVICE_NAME_GLOSS = "팩트 · AI와 같이 하는 편안한 팀플";
/** 랜딩 제목과 브라우저 탭 제목. 쉼표에서 두 줄로 나뉜다 */
export const SERVICE_TAGLINE = "팀플 스트레스는 이제 그만, 감정 말고 PACT로";
/** 검색·공유 미리보기에 나오는 설명 */
export const SERVICE_DESCRIPTION =
  "스트레스 받던 팀플은 이제 그만. 팀원 각자 AI에게 따로 말하면 담당·기한·팀 룰이 담긴 합의안 한 장으로 정리해요. 할 일 나누기부터 하기 어려운 말 전하기, 계획 다시 짜기까지 AI가 같이 해요.";

/** 방 인원 */
export const MIN_MEMBERS = 2;
export const MAX_MEMBERS = 6;

/** 과제 분석으로 뽑는 작업 수 */
export const MIN_WORK_ITEMS = 3;
export const MAX_WORK_ITEMS = 8;

/** 이야기하기 턴 수 (사용자 답 기준) */
export const INTRO_MIN_TURNS = 4;
export const INTRO_MAX_TURNS = 5;
export const RECHECK_MIN_TURNS = 2;
export const RECHECK_MAX_TURNS = 3;

/** 입력 길이 제한 (글자 수) */
export const MAX_ANSWER_LENGTH = 1200;
export const MAX_VENT_LENGTH = 2000;
export const MAX_BRIEF_LENGTH = 12000;
export const MAX_NOTE_LENGTH = 600;
export const MAX_NAME_LENGTH = 12;
export const MAX_ROOM_NAME_LENGTH = 60;
/** Vercel 요청 본문 한도(4.5MB) 안쪽 */
export const MAX_PDF_BYTES = 4 * 1024 * 1024;

/** 비용 보호 */
export const MAX_AI_CALLS_PER_ROOM = 150;
export const MAX_REVISIONS_PER_ROUND = 5;
export const DAILY_LIMIT_PER_IP = { createRoom: 20, analyze: 30, demo: 20 } as const;
/** 서비스 전체의 하루 상한. 공개된 데모 주소로 누가 몰려도 API 비용이 이 안에서 멈춘다. aiQuality 는 합의안 생성(비싼 모델) 횟수 */
export const DAILY_LIMIT_GLOBAL = { demo: 150, analyze: 100, createRoom: 150, ai: 2000, aiQuality: 250, mail: 400 } as const;

/** 비밀번호 */
export const PIN_LENGTH = 4;
export const PIN_MAX_FAILURES = 5;
/** 처음 잠기면 5분. 다시 잠길 때마다 두 배로 늘고 최대 60분 — 4자리 번호를 하나씩 넣어 보는 시도를 막는다 */
export const PIN_LOCK_MINUTES = 5;
export const PIN_LOCK_MAX_MINUTES = 60;

/** 폴링 간격(ms) */
export const POLL_INTERVAL_MS = 4000;

/**
 * 합의안 생성 작업이 이 시간(ms)을 넘기면 멈춘 것으로 보고 다시 시도할 수 있게 한다.
 * AI 호출의 최대 시간(130초 x 2회)보다 길고 함수 제한 시간(300초)보다 짧아야 한다.
 */
export const JOB_STALE_MS = 280_000;

/** 데모 방 */
export const DEMO_DEADLINE_DAYS = 21;
export const DEMO_SKIP_DAYS = 7;
