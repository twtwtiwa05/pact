"use client";

import { useEffect } from "react";

/**
 * 털어놓기 화면에서 부른다. 화면 전체(브라우저 바탕 포함)를 어두운 톤으로 바꾸고,
 * 화면을 떠나면 원래 크림색으로 되돌린다.
 */
export function useNightTone(): void {
  useEffect(() => {
    const root = document.documentElement;
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previousTheme = themeMeta?.content ?? null;

    root.dataset.tone = "night";
    if (themeMeta) themeMeta.content = "#1c1b18";

    return () => {
      delete root.dataset.tone;
      if (themeMeta && previousTheme) themeMeta.content = previousTheme;
    };
  }, []);
}
