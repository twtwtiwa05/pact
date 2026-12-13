import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Room } from "@/lib/types";
import { ROOM_CODE_PATTERN } from "../ids";
import { createCounters } from "./memory";
import type { RoomStore } from "./types";

const LOCKED_CODES = new Set(["EPERM", "EBUSY", "EACCES"]);
const LOCKED_ATTEMPTS = 10;
const LOCKED_WAIT_MS = 20;
let tempSeq = 0;

/**
 * Windows 에서는 다른 요청이 읽고 있거나 동기화 프로그램(OneDrive 등)이 잡고 있는 파일을
 * 바꿔치기하면 EPERM 이 난다. 잠깐 기다렸다 다시 한다(최대 약 1초).
 */
async function whenUnlocked<T>(task: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await task();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "";
      if (!LOCKED_CODES.has(code) || attempt >= LOCKED_ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, LOCKED_WAIT_MS * attempt));
    }
  }
}

/**
 * 로컬 개발용 파일 저장소. .data/rooms/<code>.json 에 방 하나씩 둔다.
 * 개발 서버는 프로세스가 하나이므로 방 코드별 줄 세우기만으로 저장 순서를 지킨다.
 */
export function createFileStore(baseDir = path.join(process.cwd(), ".data", "rooms")): RoomStore {
  const queues = new Map<string, Promise<unknown>>();
  const incr = createCounters();

  const fileOf = (code: string): string => {
    // 방 코드는 정해진 글자만 허용한다(경로 조작 방지)
    if (!ROOM_CODE_PATTERN.test(code)) throw new Error("invalid room code");
    return path.join(baseDir, `${code}.json`);
  };

  const read = async (code: string): Promise<Room | null> => {
    try {
      return JSON.parse(await whenUnlocked(() => readFile(fileOf(code), "utf8"))) as Room;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  };

  const write = async (room: Room): Promise<void> => {
    await mkdir(baseDir, { recursive: true });
    const target = fileOf(room.code);
    tempSeq += 1;
    const temp = `${target}.${process.pid}.${Date.now()}.${tempSeq}.tmp`;
    await writeFile(temp, JSON.stringify(room), "utf8");
    await whenUnlocked(() => rename(temp, target));
  };

  /** 같은 방에 대한 읽고-쓰기를 한 줄로 세운다 */
  const enqueue = <T>(code: string, task: () => Promise<T>): Promise<T> => {
    const previous = queues.get(code) ?? Promise.resolve();
    const next = previous.then(task, task);
    queues.set(
      code,
      next.catch(() => undefined),
    );
    return next;
  };

  return {
    kind: "file",
    async get(code) {
      if (!ROOM_CODE_PATTERN.test(code)) return null;
      return read(code);
    },
    async create(room) {
      await enqueue(room.code, async () => {
        if (await read(room.code)) throw new Error("room code collision");
        await write(room);
      });
    },
    async save(room, expectedVersion) {
      return enqueue(room.code, async () => {
        const current = await read(room.code);
        if (!current || current.version !== expectedVersion) return false;
        await write(room);
        return true;
      });
    },
    async incr(key, ttlSeconds) {
      return incr(key, ttlSeconds);
    },
  };
}
