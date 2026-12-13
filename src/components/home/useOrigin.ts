"use client";

import { useSyncExternalStore } from "react";

const subscribe = (): (() => void) => () => {};
const getOrigin = (): string => window.location.origin;
const getServerOrigin = (): string => "";

/** 지금 주소의 origin (예: https://example.com). 서버 렌더링 중에는 빈 문자열이다 */
export function useOrigin(): string {
  return useSyncExternalStore(subscribe, getOrigin, getServerOrigin);
}
