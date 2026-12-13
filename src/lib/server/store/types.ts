import type { Room } from "@/lib/types";

/**
 * 방 저장소. 방 하나가 문서 하나다.
 * 구현은 Postgres(배포), 파일(로컬 개발), 메모리(테스트) 세 가지이고 호출하는 쪽은 구분하지 않는다.
 */
export interface RoomStore {
  readonly kind: "postgres" | "file" | "memory";
  get(code: string): Promise<Room | null>;
  create(room: Room): Promise<void>;
  /**
   * 저장된 version 이 expectedVersion 과 같을 때만 덮어쓴다(낙관적 잠금).
   * 다른 요청이 먼저 저장했으면 false 를 돌려준다.
   */
  save(room: Room, expectedVersion: number): Promise<boolean>;
  /** 횟수 제한용 카운터. +1 한 값을 돌려주고, ttlSeconds 가 지나면 0부터 다시 센다 */
  incr(key: string, ttlSeconds: number): Promise<number>;
}
