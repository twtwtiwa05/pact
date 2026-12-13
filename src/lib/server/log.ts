/**
 * 서버 로그. 대화 원문이나 비밀번호 같은 내용은 절대 넘기지 않는다 — 식별자와 오류 종류만 남긴다.
 */
type LogFields = Record<string, string | number | boolean | null | undefined>;

function write(level: "warn" | "error", event: string, fields?: LogFields): void {
  const line = JSON.stringify({ level, event, at: new Date().toISOString(), ...fields });
  if (level === "error") console.error(line);
  else console.warn(line);
}

export const log = {
  warn: (event: string, fields?: LogFields): void => write("warn", event, fields),
  error: (event: string, fields?: LogFields): void => write("error", event, fields),
};

/** 알 수 없는 오류에서 로그에 남길 짧은 설명을 뽑는다 */
export function describeError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`.slice(0, 300);
  return String(error).slice(0, 300);
}
