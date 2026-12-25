import { useSyncExternalStore } from "react";

// Must match the compact-layout @media rules in App.css.
const QUERY = "(max-width: 820px), (max-width: 1000px) and (max-height: 500px)";

const subscribe = (notify: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

/** True on phones and small tablets, where one lesson step fills the screen. */
export function useCompactLayout(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
}
