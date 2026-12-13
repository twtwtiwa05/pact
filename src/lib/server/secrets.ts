/**
 * 비밀번호·세션 토큰 해시. 프레임워크에 기대지 않는 순수 함수라 어디서든(테스트 포함) 쓸 수 있다.
 * 비밀번호는 scrypt 해시로, 세션 토큰은 SHA-256 해시로만 저장한다.
 */
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SCRYPT_KEY_LENGTH = 32;

export const newSalt = (): string => randomBytes(16).toString("hex");

export function hashPin(pin: string, salt: string): string {
  return scryptSync(pin, salt, SCRYPT_KEY_LENGTH).toString("hex");
}

export function verifyPin(pin: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPin(pin, salt), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const newSessionToken = (): string => randomBytes(32).toString("base64url");

export const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");
