import { randomInt } from "node:crypto";

/** 헷갈리는 글자(0/o, 1/l/i)를 뺀 31자 */
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function randomString(length: number): string {
  let out = "";
  for (let index = 0; index < length; index += 1) {
    out += ALPHABET[randomInt(ALPHABET.length)];
  }
  return out;
}

/**
 * 방 코드. 링크가 곧 초대장이라 추측할 수 없어야 한다.
 * 31^16 ≈ 7×10^23 가지 — 무작위 대입으로는 찾을 수 없다.
 */
export const newRoomCode = (): string => randomString(16);

export const newId = (prefix: string): string => `${prefix}_${randomString(10)}`;

export const ROOM_CODE_PATTERN = /^[a-z2-9]{16}$/;
