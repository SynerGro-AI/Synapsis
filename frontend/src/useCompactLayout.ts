import { useEffect, useSyncExternalStore } from "react";

// Must match the compact-layout @media rules in App.css.
const QUERY = "(max-width: 820px), (max-width: 1000px) and (max-height: 500px)";

const subscribe = (notify: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

/** True when a finger is the main pointer, so typing uses an on-screen keyboard. */
export const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;

/**
 * Phones slide the keyboard over the page without resizing it. Publish the height
 * that is still visible as --screen-height, so the current step fits above the keys.
 */
export function useKeyboardAwareHeight(active: boolean): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const root = document.documentElement;
    const update = () => {
      // Ignore pinch zoom and the browser's own address bar.
      const keyboardOpen = viewport.scale < 1.05 && window.innerHeight - viewport.height > 120;
      if (!keyboardOpen) {
        root.style.removeProperty("--screen-height");
        return;
      }
      root.style.setProperty("--screen-height", `${Math.round(viewport.height)}px`);
      requestAnimationFrame(() => {
        const field = document.activeElement;
        if (!field?.closest(".main .content")) return;
        document.querySelector(".mobile-tabs")?.scrollIntoView({ block: "start" });
        if (!field.closest(".phone-editor")) field.scrollIntoView({ block: "nearest" });
      });
    };
    viewport.addEventListener("resize", update);
    return () => {
      viewport.removeEventListener("resize", update);
      root.style.removeProperty("--screen-height");
    };
  }, [active]);
}

/** True on phones and small tablets, where one lesson step fills the screen. */
export function useCompactLayout(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches);
}
