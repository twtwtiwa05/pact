"use client";

/**
 * 방 안 모든 화면의 껍데기.
 * - 방 상태를 불러오고 몇 초마다 새로 고친다(폴링)
 * - 아직 입장하지 않았으면 입장 화면을 보여 준다
 * - 전원이 이야기를 마치면 합의안 생성을 한 번 실행한다
 * - 데모 방이면 화면 아래 "데모용" 띠를 붙인다
 *
 * 방 안 화면은 useRoom() 으로 상태를, useAction() 으로 서버 호출을 다룬다.
 */
import { createContext, use, useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ApiError, errorMessage, getRoom, runAgreementJob } from "@/lib/api-client";
import { POLL_INTERVAL_MS } from "@/lib/config";
import type { RoomResponse, RoomView } from "@/lib/view-types";
import { ErrorScreen, LoadingScreen } from "@/components/ui";
import { DemoBar } from "./DemoBar";
import { JoinScreen } from "./JoinScreen";

const MAX_JOB_RETRIES = 5;
const JOB_RETRY_DELAY_MS = 6000;

type RoomContextValue = {
  room: RoomView;
  /** 서버 호출 결과로 받은 최신 상태를 반영한다 */
  setRoom: (room: RoomView) => void;
  /** 지금 바로 다시 불러온다 */
  refresh: () => Promise<void>;
  /** 화면 위에 잠깐 떴다 사라지는 한 줄 알림 */
  notify: (message: string) => void;
  /** 방 안 주소를 만든다: href() → /r/CODE, href("talk") → /r/CODE/talk */
  href: (path?: string) => string;
};

const RoomContext = createContext<RoomContextValue | null>(null);

export function useRoom(): RoomContextValue {
  const value = use(RoomContext);
  if (!value) throw new Error("useRoom 은 방 화면 안에서만 쓸 수 있어요.");
  return value;
}

type ActionState = {
  /** 서버 호출을 실행하고 결과를 방 상태에 반영한다. 실패하면 null 을 돌려주고 error 가 채워진다 */
  run: (action: () => Promise<RoomView>) => Promise<RoomView | null>;
  isPending: boolean;
  /** 사용자에게 그대로 보여 줄 수 있는 문장 */
  error: string | null;
  clearError: () => void;
};

/** 버튼 하나의 서버 호출을 다루는 훅. 로딩과 오류 상태를 함께 준다 */
export function useAction(): ActionState {
  const { setRoom } = useRoom();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (action: () => Promise<RoomView>): Promise<RoomView | null> => {
      setIsPending(true);
      setError(null);
      try {
        const next = await action();
        setRoom(next);
        return next;
      } catch (caught) {
        setError(errorMessage(caught));
        return null;
      } finally {
        setIsPending(false);
      }
    },
    [setRoom],
  );

  const clearError = useCallback(() => setError(null), []);
  return { run, isPending, error, clearError };
}

type LoadState =
  | { phase: "loading" }
  | { phase: "missing" }
  | { phase: "failed"; message: string }
  | { phase: "ready"; data: RoomResponse };

type RoomShellProps = {
  code: string;
  children: ReactNode;
};

export function RoomShell({ code, children }: RoomShellProps) {
  const [state, setState] = useState<LoadState>({ phase: "loading" });
  const [toast, setToast] = useState<string | null>(null);
  /** 화면에서 받은 최신 상태가 늦게 도착한 폴링 결과에 덮이지 않게 하는 번호표 */
  const stamp = useRef(0);
  const triggeredJob = useRef<string | null>(null);
  const jobRetryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jobRetries = useRef(0);
  const [jobRetryTick, setJobRetryTick] = useState(0);
  /** 지금 화면의 주인. 데모에서 팀원을 바꾼 뒤 늦게 도착한 이전 팀원 시점의 응답을 버리는 데 쓴다 */
  const meId = useRef<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const apply = useCallback((data: RoomResponse) => {
    stamp.current += 1;
    meId.current = data.joined ? data.me.id : null;
    setState({ phase: "ready", data });
  }, []);

  const load = useCallback(
    async (isBackground: boolean) => {
      const startedAt = stamp.current;
      try {
        const data = await getRoom(code);
        if (stamp.current === startedAt) apply(data);
      } catch (caught) {
        if (caught instanceof ApiError && caught.code === "not_found") {
          setState({ phase: "missing" });
          return;
        }
        // 폴링 중 한 번 실패한 것은 조용히 넘기고 다음 차례에 다시 시도한다
        if (!isBackground) setState({ phase: "failed", message: errorMessage(caught) });
      }
    },
    [apply, code],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    const timer = setInterval(tick, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const href = useCallback((path?: string) => (path ? `/r/${code}/${path}` : `/r/${code}`), [code]);

  // 합의안을 만들 차례인데 아직 아무도 돌리지 않았으면 내가 한 번 실행한다.
  // 서버가 잠금을 걸어 여러 명이 동시에 눌러도 한 번만 돈다. 실패하면 방 홈에 다시 시도 버튼이 나온다.
  const room = state.phase === "ready" && state.data.joined ? state.data : null;
  const jobKey =
    room && room.step === "generating" && room.job === null
      ? `${room.round}:${room.agreement?.id ?? "first"}:${room.agreement?.revision ?? 0}`
      : null;

  useEffect(() => {
    if (!jobKey || triggeredJob.current === jobKey) return;
    triggeredJob.current = jobKey;
    const startedAs = meId.current;
    runAgreementJob(code)
      .then((next) => {
        jobRetries.current = 0;
        // 수십 초 걸리는 사이 데모에서 다른 팀원으로 바꿨다면, 이전 팀원 시점의 응답은 쓰지 않는다
        if (meId.current === startedAs) apply(next);
        else void load(true);
      })
      .catch(() => {
        void load(true);
        // 연결 문제 등으로 실행조차 못 했으면 잠시 뒤 다시 건다 (서버가 잠금을 걸어 중복 실행은 없다)
        if (jobRetries.current >= MAX_JOB_RETRIES) return;
        jobRetries.current += 1;
        jobRetryTimer.current = setTimeout(() => {
          triggeredJob.current = null;
          setJobRetryTick((tick) => tick + 1);
        }, JOB_RETRY_DELAY_MS);
      });
  }, [apply, code, jobKey, jobRetryTick, load]);

  useEffect(() => {
    return () => {
      if (jobRetryTimer.current) clearTimeout(jobRetryTimer.current);
    };
  }, []);

  if (state.phase === "loading") return <LoadingScreen message="방을 열고 있어요" />;

  if (state.phase === "missing") {
    return (
      <ErrorScreen
        title="방을 찾지 못했어요"
        description="링크를 다시 확인해 주세요"
        href="/"
      />
    );
  }

  if (state.phase === "failed") {
    return (
      <ErrorScreen
        title="방을 불러오지 못했어요"
        description={state.message}
        actionLabel="다시 시도"
        onAction={() => {
          setState({ phase: "loading" });
          void load(false);
        }}
        href="/"
      />
    );
  }

  if (!state.data.joined) {
    return <JoinScreen lobby={state.data} onJoined={apply} />;
  }

  const value: RoomContextValue = { room: state.data, setRoom: apply, refresh, notify, href };

  return (
    <RoomContext value={value}>
      {children}
      {state.data.demo && <DemoBar />}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-6" role="status">
          <p className="animate-rise rounded-full bg-ink px-4 py-2.5 text-note font-medium text-paper shadow-card">
            {toast}
          </p>
        </div>
      )}
    </RoomContext>
  );
}
