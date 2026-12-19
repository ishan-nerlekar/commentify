"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { glitchText, lcdClock } from "@/lib/lcd";

export type DeckTrack = {
  id: string;
  title: string;
  cover: string | null;
  /** The second the display stops on: your second, or the hottest moment. */
  atMs: number | null;
  /** What the display reads under the clock. */
  note: string;
  /** Top-left of the display, e.g. "NOW PLAYING" or "YOUR SECOND". */
  label: string;
};

type Shown = { label: string; track: string; clock: string; note: string };
// When each line starts settling (ms after the glitch starts) and how far apart its characters lock in.
const SETTLE: Record<keyof Shown, [number, number]> = { label: [0, 35], track: [120, 30], clock: [280, 150], note: [180, 13] };
const BLANK: Shown = { label: "", track: "", clock: "", note: "" };

const finalFor = (t: DeckTrack, i: number, n: number): Shown => ({
  label: t.label,
  track: `TRACK ${String(i + 1).padStart(2, "0")} OF ${String(n).padStart(2, "0")}`,
  clock: lcdClock(t.atMs ?? 0),
  note: t.note,
});

/**
 * The listening deck: a cover, a dot-matrix display and four keys, one per song. Pressing a key glitches the
 * display over to that song. With `intro`, the deck takes part in the home page's opening (see Opening): its display
 * stays blank while the word lands, then glitches into the first song.
 */
export function Deck(props: { tracks: DeckTrack[]; intro?: boolean; action: string }) {
  return props.tracks.length ? <DeckBody {...props} /> : null;
}

function DeckBody({ tracks, intro = false, action }: { tracks: DeckTrack[]; intro?: boolean; action: string }) {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<Shown>(() => finalFor(tracks[0], 0, tracks.length));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach((t) => (clearInterval(t), clearTimeout(t)));
    timers.current = [];
  };

  const glitchTo = useCallback(
    (i: number) => {
      clear();
      const target = finalFor(tracks[i], i, tracks.length);
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(target);
      const g0 = Date.now();
      const tick = setInterval(() => {
        const ms = Date.now() - g0;
        let done = true;
        const next = { ...BLANK };
        for (const k of Object.keys(target) as (keyof Shown)[]) {
          const [start, gap] = SETTLE[k];
          next[k] = glitchText(target[k], start, gap, ms);
          if (ms < start + target[k].length * gap) done = false;
        }
        setShown(next);
        if (done) clearInterval(tick);
      }, 45);
      timers.current.push(tick);
    },
    [tracks],
  );

  useEffect(() => {
    if (!intro) return;
    const onLanded = () => {
      setIndex(0);
      glitchTo(0);
    };
    addEventListener("cuenote:landed", onLanded);
    // While the opening is still on screen, blank the display so the word lands on an empty screen.
    const overlay = document.querySelector(".intro");
    const frame = requestAnimationFrame(() => {
      if (overlay?.isConnected && getComputedStyle(overlay).display !== "none") setShown(BLANK);
    });
    return () => {
      removeEventListener("cuenote:landed", onLanded);
      cancelAnimationFrame(frame);
      clear();
    };
  }, [intro, glitchTo]);

  const replay = () => {
    clear();
    setShown(BLANK);
    dispatchEvent(new Event("cuenote:replay"));
  };

  const select = (i: number) => {
    if (i === index) return;
    setIndex(i);
    glitchTo(i);
  };

  const t = tracks[index];
  return (
    <>
      <div className="deck">
        <Link href={`/track/${t.id}`} className="deck-cover" aria-label={`Open ${t.title}`}>
          {t.cover ? <img src={t.cover} alt="" fetchPriority="high" /> : <span className="cover-blank" />}
        </Link>
        <div className="deck-right">
          <div className="lcd" aria-live="polite">
            <p className="lcd-top">
              <span className="lcd-label">{shown.label}</span>
              <span>{shown.track}</span>
            </p>
            <p className="lcd-clock">
              {shown.clock}
            </p>
            <p className="lcd-note">{shown.note}</p>
          </div>
          <div className="deck-controls">
            <div className="keys" role="group" aria-label="Songs">
              {tracks.map((k, i) => (
                <button key={k.id} type="button" className="key" aria-pressed={i === index} onClick={() => select(i)}>
                  <span className="key-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="key-label">{k.title}</span>
                </button>
              ))}
            </div>
            <Link href={`/track/${t.id}`} className="key-big">
              {action}
            </Link>
          </div>
        </div>
      </div>
      {intro && (
        <button type="button" className="link replay" onClick={replay}>
          Replay opening
        </button>
      )}
    </>
  );
}
