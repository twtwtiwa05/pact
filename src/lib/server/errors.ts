/**
 * 사용자에게 그대로 보여 줄 수 있는 오류. message 는 해요체 한 문장이다.
 * 내부 사정(스택, 키, 쿼리)은 여기에 담지 않고 로그로만 남긴다.
 */
export class AppError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

export const notFound = (): AppError => new AppError("not_found", "방을 찾지 못했어요.", 404);

export const needJoin = (): AppError =>
  new AppError("need_join", "먼저 방에 입장해 주세요.", 401);

export const badInput = (message: string): AppError => new AppError("bad_input", message, 400);

export const wrongStep = (message: string): AppError => new AppError("wrong_step", message, 409);

export const tooMany = (message: string): AppError => new AppError("rate_limited", message, 429);

export const conflict = (): AppError =>
  new AppError("conflict", "다른 변경과 겹쳤어요. 잠시 뒤에 다시 시도해 주세요.", 409);
