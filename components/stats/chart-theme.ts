"use client";

import { useMemo, useSyncExternalStore } from "react";

export type ChartTheme = {
  text: string;
  muted: string;
  grid: string;
  panel: string;
  border: string;
  fontFamily: string;
  reducedMotion: boolean;
};

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const readTheme = () => document.documentElement.getAttribute("data-theme") ?? "dark";

/** Colours read from the live CSS variables, so charts follow the light/dark toggle. */
export function useChartTheme(): ChartTheme {
  const theme = useSyncExternalStore(subscribe, readTheme, () => "dark");
  return useMemo(() => {
    void theme; // recompute whenever the theme attribute changes
    const cs = getComputedStyle(document.documentElement);
    const v = (name: string) => cs.getPropertyValue(name).trim();
    return {
      text: v("--color-base-content"),
      muted: v("--muted"),
      grid: v("--track"),
      panel: v("--color-base-100"),
      border: v("--color-base-300"),
      fontFamily: getComputedStyle(document.body).fontFamily,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    };
  }, [theme]);
}
