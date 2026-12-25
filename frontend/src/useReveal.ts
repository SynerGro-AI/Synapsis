import { useEffect, useRef, useState } from "react";

const prefersStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * How much of a graph to show, from 0 to 1, growing over `duration` milliseconds.
 * Pass 0 to show everything at once. `replay` starts it again.
 */
export function useReveal(duration: number): [number, () => void] {
  const [still] = useState(prefersStill);
  const [playing, setPlaying] = useState(0);
  const [progress, setProgress] = useState(0);
  const skip = still || duration <= 0;

  // Read on every frame, so points that arrive while drawing do not start it again.
  const length = useRef(duration);
  useEffect(() => {
    length.current = duration;
  }, [duration]);

  useEffect(() => {
    if (skip) return;
    let frame = 0;
    let start: number | null = null;
    const draw = (now: number) => {
      start ??= now;
      const next = Math.min(1, (now - start) / length.current);
      setProgress(next);
      if (next < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [playing, skip]);

  return [
    skip ? 1 : progress,
    () => {
      setProgress(0);
      setPlaying((count) => count + 1);
    },
  ];
}
