/**
 * 계정 없는 인증: 방 코드 + 이름 선택 + 4자리 비밀번호 + 쿠키 세션.
 * 쿠키에는 "팀원id.토큰"이 들어가고, 서버에는 토큰의 해시만 남는다.
 */
import { cookies } from "next/headers";
import type { Member, Room } from "@/lib/types";
import { needJoin } from "./errors";
import { hashToken } from "./secrets";
import { loadRoom } from "./store";

const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const cookieName = (code: string): string => `ht_${code}`;

export async function setSessionCookie(code: string, memberId: string, token: string): Promise<void> {
  const jar = await cookies();
  jar.set(cookieName(code), `${memberId}.${token}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

/** 쿠키로 이 방의 팀원을 찾는다. 없거나 맞지 않으면 null */
export async function readSessionMember(room: Room): Promise<Member | null> {
  const jar = await cookies();
  const value = jar.get(cookieName(room.code))?.value;
  if (!value) return null;

  const separator = value.indexOf(".");
  if (separator <= 0) return null;
  const memberId = value.slice(0, separator);
  const tokenHash = hashToken(value.slice(separator + 1));

  const member = room.members.find((candidate) => candidate.id === memberId);
  if (!member) return null;
  return member.sessionHashes.includes(tokenHash) ? member : null;
}

/** 방을 불러오고, 입장한 팀원인지 확인한다. 아니면 need_join 오류 */
export async function requireMember(code: string): Promise<{ room: Room; member: Member }> {
  const room = await loadRoom(code);
  const member = await readSessionMember(room);
  if (!member) throw needJoin();
  return { room, member };
}
