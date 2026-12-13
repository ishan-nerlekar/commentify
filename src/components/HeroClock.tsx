"use client";

import { useEffect, useState } from "react";
import { clock } from "@/lib/format";

/** The page's one entrance: the clock runs from 0:00 up to the moment, like a song reaching its second. */
export function HeroClock({ to }: { to: number }) {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setMs(to);
    const start = performance.now();
    const run = 1800;
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / run);
      setMs(to * (1 - Math.pow(1 - t, 3))); // ease out: it slows into the second
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return (
    <p className="opening-clock" aria-label={clock(to)}>
      {clock(ms)}
    </p>
  );
}
