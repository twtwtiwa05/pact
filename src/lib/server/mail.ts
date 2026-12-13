/**
 * 알림 메일. SMTP(예: Gmail 앱 비밀번호) 환경 변수가 있을 때만 보낸다.
 * 설정이 없으면 조용히 건너뛰고, 화면의 "단톡 문구 복사" 버튼이 그 역할을 대신한다.
 * 메일 실패는 서비스 흐름을 막지 않는다(로그만 남긴다).
 */
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { DAILY_LIMIT_GLOBAL, SERVICE_NAME } from "@/lib/config";
import type { Room } from "@/lib/types";
import { describeError, log } from "./log";
import { getStore } from "./store";

export type MailKind = "invite" | "agreement" | "revised" | "recheck" | "confirmed";

interface MailCopy {
  subject: string;
  lines: string[];
  path: string;
  button: string;
}

const DAY_SECONDS = 86_400;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** 예시 주소로는 보내지 않는다 (데모 방, 테스트) */
const SKIP_DOMAINS = ["example.com", "example.org", "example.net"];

let transporter: Transporter | null = null;

export function isMailEnabled(): boolean {
  return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter(): Transporter {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

function copyFor(kind: MailKind, room: Room): MailCopy {
  const title = `'${room.name}'`;
  switch (kind) {
    case "invite":
      return {
        subject: `[${SERVICE_NAME}] ${title} 팀 방이 열렸어요`,
        lines: [
          `${title} 팀 방이 열렸어요.`,
          "링크로 들어와 내 이름을 고르고, 내 상황을 AI에게 말해 주세요.",
          "쓴 글은 나와 AI만 봐요. 모두 마치면 담당·기한·팀 룰이 담긴 합의안이 나와요.",
        ],
        path: "",
        button: "방에 들어가기",
      };
    case "agreement":
      return {
        subject: `[${SERVICE_NAME}] ${title} 합의안이 나왔어요`,
        lines: [`${title} 합의안이 나왔어요.`, "읽어 보고 동의하거나 수정을 요청해 주세요. 모두 동의하면 확정돼요."],
        path: "/agreement",
        button: "합의안 보기",
      };
    case "revised":
      return {
        subject: `[${SERVICE_NAME}] ${title} 합의안을 고쳤어요`,
        lines: [`${title} 합의안을 요청대로 고쳤어요.`, "바뀐 점을 확인하고 다시 동의해 주세요."],
        path: "/agreement",
        button: "바뀐 점 보기",
      };
    case "recheck":
      return {
        subject: `[${SERVICE_NAME}] ${title} 계획을 다시 짜요`,
        lines: [
          `${title} 계획을 다시 짜기로 했어요.`,
          "각자 지금 상황을 AI에게 짧게 말해 주세요.",
          "모두 마치면 AI가 담당과 기한을 새로 짜요.",
        ],
        path: "",
        button: "내 상황 말하기",
      };
    case "confirmed":
      return {
        subject: `[${SERVICE_NAME}] ${title} 합의안이 확정됐어요`,
        lines: [`${title} 합의안이 확정됐어요.`, "내 할 일과 기한을 확인해 주세요."],
        path: "/board",
        button: "할 일 보기",
      };
  }
}

const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function renderHtml(copy: MailCopy, url: string): string {
  const paragraphs = copy.lines
    .map((line) => `<p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:#23211d">${escapeHtml(line)}</p>`)
    .join("");
  return [
    `<div style="background:#f5efe3;padding:32px 20px;font-family:-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif">`,
    `<div style="max-width:440px;margin:0 auto;background:#fffdf8;border:1px solid #e2d9c6;border-radius:18px;padding:28px 24px">`,
    `<p style="margin:0 0 18px;font-size:14px;font-weight:700;color:#2f6b4f">${escapeHtml(SERVICE_NAME)}</p>`,
    paragraphs,
    `<a href="${escapeHtml(url)}" style="display:inline-block;margin-top:10px;background:#2f6b4f;color:#fffdf8;text-decoration:none;font-weight:600;font-size:16px;padding:14px 22px;border-radius:14px">${escapeHtml(copy.button)}</a>`,
    `<p style="margin:22px 0 0;font-size:13px;line-height:1.5;color:#9b9486">이 메일은 팀 방 알림용으로만 보내요.</p>`,
    `</div></div>`,
  ].join("");
}

/**
 * 방의 팀원 전원(이메일이 있는 사람)에게 알림을 보낸다. 보낸 수를 돌려준다.
 * 데모 방이거나 설정이 없으면 0.
 */
export async function notifyMembers(room: Room, kind: MailKind, origin: string): Promise<number> {
  if (!isMailEnabled() || room.demo) return 0;

  const recipients = room.members
    .map((member) => member.email.trim())
    .filter((email) => EMAIL_PATTERN.test(email))
    .filter((email) => !SKIP_DOMAINS.some((domain) => email.toLowerCase().endsWith(`@${domain}`)));
  if (recipients.length === 0) return 0;

  // 누군가 방을 계속 만들어 임의의 주소로 메일을 뿌리지 못하게, 서비스 전체의 하루 발송 수를 묶는다
  const noticesToday = await getStore().incr("limit:mail:all", DAY_SECONDS);
  if (noticesToday > DAILY_LIMIT_GLOBAL.mail) {
    log.warn("mail.daily_cap");
    return 0;
  }

  const copy = copyFor(kind, room);
  const url = `${origin}/r/${room.code}${copy.path}`;
  const from = process.env.MAIL_FROM ?? `"${SERVICE_NAME}" <${process.env.SMTP_USER}>`;
  const text = [...copy.lines, "", url].join("\n");
  const html = renderHtml(copy, url);

  const results = await Promise.allSettled(
    recipients.map((to) => getTransporter().sendMail({ from, to, subject: copy.subject, text, html })),
  );
  const failures = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");
  if (failures.length > 0) {
    log.error("mail.send_failed", { kind, failed: failures.length, error: describeError(failures[0].reason) });
  }
  return results.length - failures.length;
}
