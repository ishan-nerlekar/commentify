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
 * display over to that song. With `intro`, the page opens on the word "cuenote", which flies into the display,
 * flickers out, and the display glitches into the first song (once a session; never with reduced motion).
 */
export function Deck(props: { tracks: DeckTrack[]; intro?: boolean; action: string }) {
  return props.tracks.length ? <DeckBody {...props} /> : null;
}

function DeckBody({ tracks, intro = false, action }: { tracks: DeckTrack[]; intro?: boolean; action: string }) {
  const [index, setIndex] = useState(0);
  // With the opening, the display starts blank: the word lands on an empty screen.
  const [shown, setShown] = useState<Shown>(() => (intro ? BLANK : finalFor(tracks[0], 0, tracks.length)));
  const [stage, setStage] = useState<"off" | "typing" | "flying">(intro ? "typing" : "off");
  const [fly, setFly] = useState("none");
  const [loading, setLoading] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const word = useRef<HTMLDivElement>(null);
  const clockEl = useRef<HTMLParagraphElement>(null);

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

  // The opening's timeline. The overlay starts typing on first render; replay() resets it first.
  const run = useCallback(() => {
    clear();
    const start = Date.now();
    timers.current.push(
      setInterval(() => setLoading(Math.min(1.5, (Date.now() - start) / 1000)), 80),
      setTimeout(() => {
        // The word flies to where the clock is, scaled to the clock's height, left edges aligned.
        const w = word.current?.getBoundingClientRect();
        const c = clockEl.current?.getBoundingClientRect();
        if (w && c) {
          const k = Math.min(c.height / w.height, c.width / w.width); // fit the display either way
          setFly(`translate(${c.left + (w.width * k) / 2 - (w.left + w.width / 2)}px, ${c.top + c.height / 2 - (w.top + w.height / 2)}px) scale(${k})`);
        }
        setStage("flying");
      }, 1500),
      setTimeout(() => {
        setStage("off");
        glitchTo(0);
        try {
          sessionStorage.setItem("cn_seen", "1"); // marked once it has played, so a cut-off opening plays again
        } catch {}
      }, 2800),
    );
  }, [glitchTo]);

  const replay = () => {
    scrollTo(0, 0);
    setStage("typing");
    setFly("none");
    setShown(BLANK);
    run();
  };

  useEffect(() => {
    if (!intro) return;
    let seen = false;
    try {
      seen = !!sessionStorage.getItem("cn_seen");
    } catch {}
    if (seen || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // The overlay is already hidden by CSS for these visitors; drop it from the tree on the next frame.
      const f = requestAnimationFrame(() => {
        setStage("off");
        setShown(finalFor(tracks[0], 0, tracks.length));
      });
      return () => cancelAnimationFrame(f);
    }
    run();
    return clear;
  }, [intro, run, tracks]);

  const select = (i: number) => {
    if (i === index) return;
    setIndex(i);
    glitchTo(i);
  };

  const t = tracks[index];
  return (
    <>
      {stage !== "off" && (
        <div className={`intro${stage === "flying" ? " flying" : ""}`} aria-hidden>
          {/* Visitors who saw it this session, or who prefer less motion, never see the overlay, even before hydration. */}
          <script dangerouslySetInnerHTML={{ __html: "try{sessionStorage.getItem('cn_seen')&&document.documentElement.setAttribute('data-seen','')}catch(e){}" }} />
          <div className="intro-ground" />
          <div className="intro-center">
            <div ref={word} className="intro-word" style={{ transform: fly }}>
              cuenote
            </div>
            <div className="intro-load">
              <div className="intro-bar">
                <span />
              </div>
              <p>00:0{Math.floor(loading)}.{String(Math.floor((loading % 1) * 100)).padStart(2, "0")} LOADING EVERY SECOND</p>
            </div>
          </div>
        </div>
      )}
      <div className="deck">
        <Link href={`/track/${t.id}`} className="deck-cover" aria-label={`Open ${t.title}`}>
          {t.cover ? <img src={t.cover} alt="" /> : <span className="cover-blank" />}
        </Link>
        <div className="deck-right">
          <div className="lcd" aria-live="polite">
            <p className="lcd-top">
              <span className="lcd-label">{shown.label}</span>
              <span>{shown.track}</span>
            </p>
            <p ref={clockEl} className="lcd-clock">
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
