import { useSyncExternalStore } from "react";

// Tailwind's lg breakpoint.
export const WIDE_SCREEN_QUERY = "(min-width: 64rem)";

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(WIDE_SCREEN_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

const isWide = () => window.matchMedia(WIDE_SCREEN_QUERY).matches;

export function useIsWideScreen() {
  return useSyncExternalStore(subscribe, isWide);
}
