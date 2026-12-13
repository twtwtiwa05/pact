import type { Room } from "@/lib/types";
import type { RoomStore } from "./types";

type Counter = { count: number; expiresAt: number };

/** 메모리 카운터. 파일 저장소와 메모리 저장소가 함께 쓴다 */
export function createCounters(): (key: string, ttlSeconds: number) => number {
  const counters = new Map<string, Counter>();
  return (key, ttlSeconds) => {
    const now = Date.now();
    const current = counters.get(key);
    const next: Counter =
      current && current.expiresAt > now
        ? { count: current.count + 1, expiresAt: current.expiresAt }
        : { count: 1, expiresAt: now + ttlSeconds * 1000 };
    counters.set(key, next);
    return next.count;
  };
}

/** 프로세스 메모리에만 두는 저장소. 테스트용이고, 재시작하면 사라진다 */
export function createMemoryStore(): RoomStore {
  const rooms = new Map<string, string>();
  const incr = createCounters();

  return {
    kind: "memory",
    async get(code) {
      const raw = rooms.get(code);
      return raw ? (JSON.parse(raw) as Room) : null;
    },
    async create(room) {
      if (rooms.has(room.code)) throw new Error("room code collision");
      rooms.set(room.code, JSON.stringify(room));
    },
    async save(room, expectedVersion) {
      const raw = rooms.get(room.code);
      if (!raw) return false;
      if ((JSON.parse(raw) as Room).version !== expectedVersion) return false;
      rooms.set(room.code, JSON.stringify(room));
      return true;
    },
    async incr(key, ttlSeconds) {
      return incr(key, ttlSeconds);
    },
  };
}
