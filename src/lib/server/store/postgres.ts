import postgres from "postgres";
import type { Room } from "@/lib/types";
import type { RoomStore } from "./types";

type RoomRow = { data: Room };
type CountRow = { count: number };

/**
 * 배포용 Postgres 저장소 (Neon, Supabase 등). 서버에서만 접근한다.
 * 방 문서를 jsonb 한 칸에 두고 version 칸으로 낙관적 잠금을 건다.
 * 값은 모두 매개변수로 넘긴다(문자열 이어 붙이기 없음).
 */
export function createPostgresStore(url: string): RoomStore {
  // prepare:false — 트랜잭션 풀러(pgbouncer, Supavisor) 뒤에서도 동작하게 한다
  const sql = postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10 });
  let ready: Promise<void> | null = null;

  const ensureSchema = (): Promise<void> => {
    if (!ready) {
      ready = (async () => {
        await sql`
          create table if not exists ht_rooms (
            code text primary key,
            version integer not null,
            data jsonb not null,
            updated_at timestamptz not null default now()
          )`;
        await sql`
          create table if not exists ht_counters (
            key text primary key,
            count integer not null,
            expires_at timestamptz not null
          )`;
      })().catch((error: unknown) => {
        ready = null;
        throw error;
      });
    }
    return ready;
  };

  return {
    kind: "postgres",
    async get(code) {
      await ensureSchema();
      const rows = await sql<RoomRow[]>`select data from ht_rooms where code = ${code}`;
      return rows[0]?.data ?? null;
    },
    async create(room) {
      await ensureSchema();
      await sql`
        insert into ht_rooms (code, version, data)
        values (${room.code}, ${room.version}, ${sql.json(room as unknown as postgres.JSONValue)})`;
    },
    async save(room, expectedVersion) {
      await ensureSchema();
      const result = await sql`
        update ht_rooms
        set data = ${sql.json(room as unknown as postgres.JSONValue)}, version = ${room.version}, updated_at = now()
        where code = ${room.code} and version = ${expectedVersion}`;
      return result.count === 1;
    },
    async incr(key, ttlSeconds) {
      await ensureSchema();
      const rows = await sql<CountRow[]>`
        insert into ht_counters (key, count, expires_at)
        values (${key}, 1, now() + make_interval(secs => ${ttlSeconds}))
        on conflict (key) do update set
          count = case when ht_counters.expires_at < now() then 1 else ht_counters.count + 1 end,
          expires_at = case when ht_counters.expires_at < now() then excluded.expires_at else ht_counters.expires_at end
        returning count`;
      return rows[0]?.count ?? 1;
    },
  };
}
