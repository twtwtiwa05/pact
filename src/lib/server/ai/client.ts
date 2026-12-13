/**
 * AI 호출을 감싸는 단 하나의 파일. 제공자나 모델을 바꿀 때는 여기만 고치면 된다.
 *
 * - 모든 호출은 서버에서 실제 모델을 부른다(미리 써 둔 답 없음).
 * - 정해진 JSON 형식(zod 스키마)으로 받아 검증하고, 형식이나 내용 검사에 걸리면 한 번 다시 시도한다.
 * - 품질이 중요한 호출(합의안·수정·재점검·과제 분석)은 quality(Sonnet), 대화처럼 빨라야 하는 호출은 fast(Haiku) 모델을 쓴다.
 *   환경 변수 AI_MODEL_QUALITY / AI_MODEL_FAST 로 코드 수정 없이 바꿀 수 있다.
 */
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import { AppError } from "../errors";
import { describeError, log } from "../log";

export type Tier = "quality" | "fast";
type Effort = "low" | "medium" | "high";

const MODELS: Record<Tier, string> = {
  quality: process.env.AI_MODEL_QUALITY || "claude-sonnet-5-5",
  fast: process.env.AI_MODEL_FAST || "claude-haiku-5-5",
};

/**
 * 추론 강도. 합의안은 규칙 위반을 서버 검사(guard)가 잡아 다시 쓰게 하므로 길게 생각시킬 필요가 없다.
 * 실측: 재점검 합의안이 medium 에서 116초를 쓰고 출력 한도에 걸려 끊겼고, low 에서는 35초에 한 번에 나왔다.
 */
const DEFAULT_EFFORT: Record<Tier, Effort> = { quality: "low", fast: "low" };
/** 생각에 쓰는 토큰도 이 한도에 들어간다. 모자라면 답이 중간에 끊기므로 넉넉히 둔다 */
const DEFAULT_MAX_TOKENS: Record<Tier, number> = { quality: 20000, fast: 8000 };
/**
 * 호출 한 번의 제한 시간. SDK의 자동 재시도는 끄고 아래 반복문이 최대 두 번 시도하므로,
 * quality 작업은 길어도 260초 안에 끝난다 (작업 잠금 시간 JOB_STALE_MS 280초, 함수 제한 300초보다 짧다).
 */
const TIMEOUT_MS: Record<Tier, number> = { quality: 130_000, fast: 25_000 };
const MAX_ATTEMPTS = 2;

/** 정책상 거절 시 서버가 대체 모델로 같은 요청을 이어서 처리하게 하는 옵션 */
const FALLBACK_BETA = "server-side-fallback-2026-07-01";

export type UserContent = string | Anthropic.Messages.ContentBlockParam[];

export interface StructuredRequest<Schema extends z.ZodType> {
  /** 로그에 남길 호출 이름 */
  label: string;
  tier: Tier;
  system: string;
  user: UserContent;
  schema: Schema;
  effort?: Effort;
  maxTokens?: number;
  /**
   * 형식은 맞지만 내용이 규칙에 어긋나는지 검사한다. 문제가 없으면 null,
   * 있으면 모델에게 돌려줄 설명을 준다. isFinalAttempt 일 때는 꼭 지켜야 하는 것만 검사한다.
   */
  check?: (value: z.infer<Schema>, isFinalAttempt: boolean) => string | null;
}

let cachedClient: Anthropic | null = null;

function getClient(): Anthropic {
  // 키 끝에 줄바꿈이나 공백이 딸려 들어와도(환경 변수를 파이프로 넣을 때 흔하다) 동작하게 다듬는다
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim() || undefined;
  if (!cachedClient) cachedClient = new Anthropic({ maxRetries: 0, apiKey });
  return cachedClient;
}

/** 다시 시도할 때: 이전 출력과 무엇이 문제였는지를 원래 요청 뒤에 덧붙인다 */
function withFeedback(user: UserContent, previous: string | null, problem: string): UserContent {
  const note = [
    "<다시_요청>",
    previous ? `방금 출력:\n${previous}` : "방금 출력은 정해진 형식을 채우지 못했어요.",
    `고쳐야 할 점:\n${problem}`,
    "위 문제를 고쳐서 전체를 처음부터 다시 출력해 주세요.",
    "</다시_요청>",
  ].join("\n\n");
  if (typeof user === "string") return `${user}\n\n${note}`;
  return [...user, { type: "text", text: note }];
}

interface ModelReply<T> {
  parsed: T | null;
  stopReason: string | null;
}

async function callModel<Schema extends z.ZodType>(
  request: StructuredRequest<Schema>,
  user: UserContent,
): Promise<ModelReply<z.infer<Schema>>> {
  const client = getClient();
  const base = {
    model: MODELS[request.tier],
    max_tokens: request.maxTokens ?? DEFAULT_MAX_TOKENS[request.tier],
    system: request.system,
    output_config: {
      format: zodOutputFormat(request.schema),
      effort: request.effort ?? DEFAULT_EFFORT[request.tier],
    },
  };
  const options = { timeout: TIMEOUT_MS[request.tier] };

  if (request.tier === "quality") {
    const message = await client.beta.messages.parse(
      {
        ...base,
        messages: [{ role: "user", content: user as Anthropic.Beta.Messages.BetaMessageContentParam }],
        betas: [FALLBACK_BETA],
        fallbacks: "default",
      },
      options,
    );
    return { parsed: message.parsed_output, stopReason: message.stop_reason };
  }

  const message = await client.messages.parse({ ...base, messages: [{ role: "user", content: user }] }, options);
  return { parsed: message.parsed_output, stopReason: message.stop_reason };
}

/**
 * 답이 출력 한도에 걸려 중간에 끊기면 SDK는 JSON 을 읽지 못해 오류를 던진다.
 * 연결 문제가 아니라 "형식을 끝까지 채우지 못한 답"이므로, 그렇게 알려 주고 다시 쓰게 한다.
 */
function isIncompleteOutput(error: unknown): boolean {
  return (
    error instanceof Anthropic.AnthropicError &&
    !(error instanceof Anthropic.APIError) &&
    /parse structured output/i.test(error.message)
  );
}

function isTransient(error: unknown): boolean {
  if (error instanceof Anthropic.APIConnectionError) return true;
  if (error instanceof Anthropic.RateLimitError || error instanceof Anthropic.InternalServerError) return true;
  return error instanceof Anthropic.APIError && typeof error.status === "number" && error.status >= 500;
}

function toAppError(error: unknown, label: string): AppError {
  if (error instanceof AppError) return error;
  log.error("ai.call_failed", { label, error: describeError(error) });

  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    return new AppError("ai_auth", "AI 연결 설정에 문제가 있어요. 운영자에게 알려 주세요.", 503);
  }
  if (error instanceof Anthropic.RateLimitError) {
    return new AppError("ai_busy", "지금 요청이 몰려 있어요. 잠시 뒤에 다시 시도해 주세요.", 503);
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new AppError("ai_timeout", "AI의 답이 너무 늦어지고 있어요. 다시 시도해 주세요.", 504);
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new AppError("ai_unreachable", "AI에 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요.", 503);
  }
  if (error instanceof Anthropic.APIError) {
    return new AppError("ai_failed", "AI가 답하는 중에 문제가 생겼어요. 다시 시도해 주세요.", 502);
  }
  // 키가 아예 없을 때 SDK가 던지는 일반 오류 등
  return new AppError("ai_unavailable", "AI를 부르지 못했어요. 잠시 뒤에 다시 시도해 주세요.", 503);
}

/**
 * 모델을 부르고, 스키마에 맞는 값을 돌려준다.
 * 형식이 틀리거나 check 에 걸리면 무엇이 문제인지 알려 주고 한 번 다시 시도한다.
 */
export async function generateStructured<Schema extends z.ZodType>(
  request: StructuredRequest<Schema>,
): Promise<z.infer<Schema>> {
  let user = request.user;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const isFinalAttempt = attempt === MAX_ATTEMPTS;
    let reply: ModelReply<z.infer<Schema>>;
    try {
      reply = await callModel(request, user);
    } catch (error) {
      if (isIncompleteOutput(error)) {
        reply = { parsed: null, stopReason: "incomplete" };
      } else if (!isFinalAttempt && isTransient(error)) {
        // 잠깐의 연결 문제·과부하·시간 초과는 한 번 더 해 본다
        log.warn("ai.transient_retry", { label: request.label, error: describeError(error) });
        continue;
      } else {
        throw toAppError(error, request.label);
      }
    }

    if (reply.stopReason === "refusal") {
      log.warn("ai.refusal", { label: request.label });
      throw new AppError("ai_refused", "이 내용은 AI가 다루지 못했어요. 표현을 바꿔 다시 시도해 주세요.", 422);
    }

    const problem =
      reply.parsed === null
        ? "출력이 정해진 JSON 형식을 끝까지 채우지 못했어요. 더 간결하게 써서 형식을 완성해 주세요."
        : (request.check?.(reply.parsed, isFinalAttempt) ?? null);

    if (reply.parsed !== null && problem === null) return reply.parsed;

    log.warn("ai.retry", { label: request.label, attempt, stop: reply.stopReason, problem: problem?.slice(0, 200) });
    user = withFeedback(request.user, reply.parsed === null ? null : JSON.stringify(reply.parsed), problem ?? "");
  }

  throw new AppError("ai_invalid", "AI가 내용을 정리하지 못했어요. 다시 시도해 주세요.", 502);
}
