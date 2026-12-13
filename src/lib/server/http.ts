/**
 * API 경로 공통 도구. 모든 응답은 { success, data } 또는 { success, error:{code,message} } 모양이다.
 */
import { NextResponse } from "next/server";
import type { z } from "zod";
import type { ApiResult } from "@/lib/view-types";
import { AppError, badInput, tooMany } from "./errors";
import { describeError, log } from "./log";
import { getStore } from "./store";

const DAY_SECONDS = 86_400;

export function ok<T>(data: T): NextResponse<ApiResult<T>> {
  return NextResponse.json({ success: true, data });
}

export function fail(error: unknown): NextResponse<ApiResult<never>> {
  if (error instanceof AppError) {
    return NextResponse.json(
      { success: false, error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  // 예상하지 못한 오류: 내용은 로그에만 남기고 사용자에게는 일반 문장만 보낸다
  log.error("api.unexpected", { error: describeError(error) });
  return NextResponse.json(
    { success: false, error: { code: "internal", message: "문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요." } },
    { status: 500 },
  );
}

/** 다른 사이트에서 보낸 요청(CSRF)을 막는다. 브라우저는 POST 에 Origin 을 붙인다 */
function assertSameOrigin(request: Request): void {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new AppError("forbidden", "허용되지 않은 요청이에요.", 403);
  }
  if (!host || originHost !== host) throw new AppError("forbidden", "허용되지 않은 요청이에요.", 403);
}

/** 경로 처리기를 감싼다: 출처 확인 → 실행 → 오류를 응답으로 */
export async function handle(request: Request, run: () => Promise<NextResponse>): Promise<NextResponse> {
  try {
    assertSameOrigin(request);
    return await run();
  } catch (error) {
    return fail(error);
  }
}

export async function readJson<Schema extends z.ZodType>(request: Request, schema: Schema): Promise<z.infer<Schema>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw badInput("요청을 읽지 못했어요. 다시 시도해 주세요.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    // 스키마에 적어 둔 문장(해요체)이 있으면 그대로 보여 준다
    throw badInput(first?.message && !/^(Invalid|Too|Expected|Unrecognized)/.test(first.message) ? first.message : "입력한 내용을 다시 확인해 주세요.");
  }
  return parsed.data;
}

const MAX_IP_LENGTH = 64;

/** 횟수 제한에 쓸 접속 주소. 플랫폼(Vercel)이 직접 채우는 헤더를 먼저 본다 */
export function clientIp(request: Request): string {
  const ip =
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local";
  return ip.slice(0, MAX_IP_LENGTH);
}

/**
 * 메일에 넣을 서비스 주소. 배포 환경에서는 설정값(APP_URL)이나 플랫폼이 알려 주는 주소만 쓴다 —
 * 요청의 Host 헤더를 믿으면 다른 사이트 링크가 담긴 메일을 보내게 만들 수 있기 때문이다.
 */
export function originOf(request: Request): string {
  const configured = process.env.APP_URL?.replace(/\/+$/, "");
  if (configured) return configured;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "localhost:3000";
  const proto = request.headers.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** 하루 횟수 제한. 넘으면 429 */
export async function limitPerDay(key: string, max: number, message: string): Promise<void> {
  const count = await getStore().incr(`limit:${key}`, DAY_SECONDS);
  if (count > max) throw tooMany(message);
}
