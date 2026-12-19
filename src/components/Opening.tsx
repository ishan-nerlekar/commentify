"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * The home page's opening, part of the page's static shell so it starts the moment the page arrives: "cuenote" types
 * out, waits for the deck to stream in ("loading every second"), flies into the deck's clock and flickers out, then
 * tells the deck ("cuenote:landed") to glitch into its first song. Once a session; never with reduced motion.
 */
export function Opening() {
  const [stage, setStage] = useState<"typing" | "flying" | "off">("typing");
  const [fly, setFly] = useState("none");
  const [loading, setLoading] = useState(0);
  const word = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach((t) => (clearInterval(t), clearTimeout(t)));
    timers.current = [];
  };

  const run = useCallback(() => {
    clear();
    const start = Date.now();
    const tick = setInterval(() => {
      const ms = Date.now() - start;
      setLoading(ms / 1000);
      const clock = document.querySelector(".deck .lcd-clock");
      // Fly once the word has typed out and the deck is on the page. If the top of the page came in without a deck
      // (picking songs), or after 8s, flicker out where it is.
      const heroIn = !!document.querySelector("section.hero:not(:empty)");
      if (ms < 1500 || (!clock && !heroIn && ms < 8000)) return;
      clearInterval(tick);
      const w = word.current?.getBoundingClientRect();
      const c = clock?.getBoundingClientRect();
      if (w && c) {
        const k = Math.min(c.height / w.height, c.width / w.width); // fit the display either way
        setFly(`translate(${c.left + (w.width * k) / 2 - (w.left + w.width / 2)}px, ${c.top + c.height / 2 - (w.top + w.height / 2)}px) scale(${k})`);
      }
      setStage("flying");
      timers.current.push(
        setTimeout(() => {
          setStage("off");
          try {
            sessionStorage.setItem("cn_seen", "1"); // marked once it has played, so a cut-off opening plays again
          } catch {}
          dispatchEvent(new Event("cuenote:landed"));
        }, 1300),
      );
    }, 80);
    timers.current.push(tick);
  }, []);

  useEffect(() => {
    let seen = false;
    try {
      seen = !!sessionStorage.getItem("cn_seen");
    } catch {}
    const onReplay = () => {
      scrollTo(0, 0);
      setFly("none");
      setStage("typing");
      run();
    };
    addEventListener("cuenote:replay", onReplay);
    let frame = 0;
    // These visitors never see the overlay (CSS hides it before hydration); drop it from the tree on the next frame.
    if (seen || matchMedia("(prefers-reduced-motion: reduce)").matches) frame = requestAnimationFrame(() => setStage("off"));
    else run();
    return () => {
      removeEventListener("cuenote:replay", onReplay);
      cancelAnimationFrame(frame);
      clear();
    };
  }, [run]);

  if (stage === "off") return null;
  return (
    <div className={`intro${stage === "flying" ? " flying" : ""}`} aria-hidden>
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
          <p>
            00:0{Math.min(9, Math.floor(loading))}.{String(Math.floor((loading % 1) * 100)).padStart(2, "0")} LOADING EVERY SECOND
          </p>
        </div>
      </div>
    </div>
  );
}
