"use client";

import { useEffect, useState } from "react";

// Counts up from 0 to `value` once on mount (respects reduced-motion by
// jumping straight to the final value). Not tied to any state change after
// that — this is a one-time "the page just loaded" flourish, not a live
// ticker. Relies on the effect cleanup (cancelAnimationFrame) to make
// React Strict Mode's dev-only mount→cleanup→remount cycle replay cleanly —
// do not add a "have we already started" ref guard here, it just leaves the
// counter stuck at 0 after the cleanup cancels the first pass's frame.
export function AnimatedNumber({
  value,
  format,
  durationMs = 900,
}: {
  value: number;
  format: (n: number) => string;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const duration = reduceMotion ? 0 : durationMs;

    const start = performance.now();
    let frame: number;
    const tick = (now: number) => {
      const progress = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out-cubic
      setDisplay(Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <span suppressHydrationWarning>{format(display)}</span>;
}
