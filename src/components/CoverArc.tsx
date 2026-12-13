"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export type ArcItem = { href: string; title: string; image: string | null; note: string };

/**
 * Covers on a curved wall that turns as you scroll past (after Griflan Labs' globe and Arc Marumo's carousel).
 * The cover facing you is named below it. Arrow keys turn it, Enter opens the one in front.
 * With reduced motion it's a plain grid.
 */
export function CoverArc({ title, items }: { title: string; items: ArcItem[] }) {
  const router = useRouter();
  const section = useRef<HTMLElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState(0);
  const n = items.length;
  const step = 360 / n;

  useEffect(() => {
    const el = section.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      ring.current?.style.setProperty("--turn", `${-p * (n - 1) * step}deg`);
      setFront(Math.round(p * (n - 1)));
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
  }, [n, step]);

  // Turning to cover i = scrolling to its share of the section.
  const turnTo = (i: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + scrollY;
    window.scrollTo({ top: top + (Math.max(0, Math.min(n - 1, i)) / (n - 1)) * (el.offsetHeight - innerHeight), behavior: "smooth" });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") turnTo(front + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") turnTo(front - 1);
    else if (e.key === "Enter") router.push(items[front].href);
    else return;
    e.preventDefault();
  };

  return (
    <section ref={section} className="arc" style={{ "--n": n, height: `${80 + n * 28}vh` } as CSSProperties} aria-labelledby="arc-title">
      <div className="arc-stage" onKeyDown={onKeyDown}>
        <h2 id="arc-title" className="section-title">
          {title}
        </h2>
        <div className="arc-view">
          <div ref={ring} className="arc-ring">
            {items.map((it, i) => (
              <Link
                key={it.href}
                href={it.href}
                className={i === front ? "arc-card front" : "arc-card"}
                style={{ "--i": i, "--a": `${i * step}deg` } as CSSProperties}
                onFocus={() => i !== front && turnTo(i)}
                aria-label={`${it.title}, ${it.note}`}
              >
                {it.image ? <img src={it.image} alt="" /> : <span className="cover-blank" />}
                <span className="arc-card-title">{it.title}</span>
              </Link>
            ))}
          </div>
        </div>
        <p className="arc-caption" aria-hidden>
          <strong>{items[front]?.title}</strong>
          <span>{items[front]?.note}</span>
        </p>
        <p className="arc-hint muted" aria-hidden>
          Scroll to turn. ← → and Enter work too.
        </p>
      </div>
    </section>
  );
}
