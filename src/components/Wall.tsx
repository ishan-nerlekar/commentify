"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

export type WallItem = { href: string; title: string; image: string | null; caption: string };

const COLS = 12; // around the sphere
const STEP = 360 / COLS;
const ROWS = [-24, 0, 24]; // degrees of latitude
const EASE = 0.4; // of the viewport height: how long the wall takes to settle in and to pull away

const smooth = (x: number) => x * x * (3 - 2 * x);
const unsmooth = (y: number) => 0.5 - Math.sin(Math.asin(1 - 2 * y) / 3); // inverse of smooth

/**
 * Where the wall is at `s` px into its section (`length` px of pinned scrolling, viewport `vh`): how far it has
 * turned (0..1, easing in and out), and `y`, a vertical offset for the pinned stage. Pinning would stop the wall dead
 * when it reaches the top and start it dead at the end; instead it keeps drifting up at scroll speed and slows to a
 * stop over the first EASE of a viewport, and speeds back up over the last, so it never jolts.
 */
export function wallMotion(s: number, length: number, vh: number) {
  const e = EASE * vh;
  const out = s - (length - e);
  const y = s < 0 ? e / 2 : s < e ? e / 2 - (s - (s * s) / (2 * e)) : out <= 0 ? 0 : -(Math.min(out, e) ** 2) / (2 * e);
  const p = smooth(Math.min(1, Math.max(0, (s - e) / Math.max(1, length - 2 * e))));
  return { p, y };
}

/**
 * Covers on the inside of a sphere that turns as you scroll past (after Griflan Labs). The cover in the middle row
 * facing you is lit and named on the display below. The 3D wall is decoration: the list of links under it is
 * what screen readers and keyboards use, and arrow keys turn the wall.
 */
export function Wall({ title, items }: { title: string; items: WallItem[] }) {
  const section = useRef<HTMLElement>(null);
  const [{ p, y }, setMotion] = useState({ p: 0, y: 0 });
  const cols = Array.from({ length: COLS }, (_, i) => items[i % items.length]);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      setMotion(wallMotion(-r.top, r.height - innerHeight, innerHeight));
    };
    const onScroll = () => (frame ||= requestAnimationFrame(update));
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const turn = -p * STEP * (COLS - 1);
  const front = Math.round(p * (COLS - 1));
  const shown = cols[front];

  // Turning to column i = scrolling to where wallMotion turns it that far.
  const turnTo = (i: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY;
    const e = EASE * innerHeight;
    const t = unsmooth(Math.max(0, Math.min(COLS - 1, i)) / (COLS - 1));
    scrollTo({ top: top + e + t * (el.offsetHeight - innerHeight - 2 * e), behavior: "smooth" });
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") turnTo(front + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") turnTo(front - 1);
    else return;
    e.preventDefault();
  };

  return (
    <section ref={section} id="rotation" className="wall" style={{ height: `${100 + COLS * 14 + 2 * EASE * 100}vh` }} aria-labelledby="wall-title">
      <div className="wall-stage" style={{ transform: `translate3d(0, ${y}px, 0)` }} onKeyDown={onKeyDown}>
        <div className="wall-head">
          <h2 id="wall-title" className="section-title">
            {title}
          </h2>
          <p className="muted">Scroll to turn the wall</p>
        </div>
        <div className="wall-view" aria-hidden>
          <div className="wall-sphere" style={{ transform: `rotateY(${turn}deg)` }}>
            {ROWS.flatMap((lat, row) =>
              cols.map((_, i) => {
                const it = cols[(i + (row - 1) * 4 + COLS) % COLS]; // the middle row runs in chart order
                const facing = row === 1 && i === front;
                return (
                  <Link
                    key={`${row}-${i}`}
                    href={it.href}
                    tabIndex={-1}
                    className={facing ? "tile front" : "tile"}
                    style={{ transform: `rotateY(${i * STEP}deg) rotateX(${lat}deg) translateZ(calc(-1 * var(--r)))` }}
                  >
                    {it.image ? (
                      // Only the middle row is shown full-size and lit: the dimmed rows get Spotify's 300px cover.
                      <img src={row === 1 ? it.image : it.image.replace("ab67616d0000b273", "ab67616d00001e02")} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <span className="cover-blank" />
                    )}
                  </Link>
                );
              }),
            )}
          </div>
        </div>
        <Link href={shown.href} className="lcd wall-caption">
          <span className="wall-caption-title">{shown.title}</span>
          <span className="wall-caption-note">{shown.caption}</span>
        </Link>
        <ul className="visually-hidden">
          {items.map((it, i) => (
            <li key={it.href}>
              <Link href={it.href} onFocus={() => turnTo(i)}>
                {it.title}, {it.caption}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
