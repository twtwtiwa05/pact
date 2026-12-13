import type { Room } from "@/lib/types";
import { conflict, notFound } from "../errors";
import { log } from "../log";
import { createFileStore } from "./file";
import { createMemoryStore } from "./memory";
import { createPostgresStore } from "./postgres";
import type { RoomStore } from "./types";

const MAX_SAVE_ATTEMPTS = 6;

/** 개발 서버의 핫 리로드에도 연결과 메모리 저장소가 유지되도록 전역에 둔다 */
const globalStore = globalThis as typeof globalThis & { __hantteutStore?: RoomStore };

function pickStore(): RoomStore {
  const url = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (url) return createPostgresStore(url);
  if (process.env.VERCEL) {
    // 서버리스에는 쓸 수 있는 디스크가 없다. 데이터베이스 주소가 없으면 인스턴스 메모리에만 남는다.
    log.error("store.no_database", { hint: "DATABASE_URL 을 설정해 주세요. 지금은 메모리에만 저장돼요." });
    return createMemoryStore();
  }
  return createFileStore();
}

export function getStore(): RoomStore {
  if (!globalStore.__hantteutStore) globalStore.__hantteutStore = pickStore();
  return globalStore.__hantteutStore;
}

/** 테스트에서 저장소를 바꿔 끼운다 */
export function setStoreForTest(store: RoomStore | null): void {
  globalStore.__hantteutStore = store ?? undefined;
}

export async function loadRoom(code: string): Promise<Room> {
  const room = await getStore().get(code);
  if (!room) throw notFound();
  return room;
}

export type Mutation<T> = (room: Room) => { room: Room; result: T };

/**
 * 방을 읽고 → 순수 함수로 새 방을 만들고 → version 이 그대로일 때만 저장한다.
 * 그 사이 다른 요청이 저장했으면 처음부터 다시 한다. mutate 는 받은 방을 고치지 말고 새 객체를 돌려줘야 한다.
 */
export async function updateRoom<T>(code: string, mutate: Mutation<T>): Promise<{ room: Room; result: T }> {
  const store = getStore();
  for (let attempt = 0; attempt < MAX_SAVE_ATTEMPTS; attempt += 1) {
    const current = await store.get(code);
    if (!current) throw notFound();

    const { room: next, result } = mutate(current);
    if (next === current) return { room: current, result };

    const toSave: Room = { ...next, version: current.version + 1, updatedAt: new Date().toISOString() };
    if (await store.save(toSave, current.version)) return { room: toSave, result };
  }
  log.warn("store.save_conflict");
  throw conflict();
}

/** 결과 값이 필요 없는 변경 */
export async function changeRoom(code: string, change: (room: Room) => Room): Promise<Room> {
  const { room } = await updateRoom(code, (current) => ({ room: change(current), result: null }));
  return room;
}
