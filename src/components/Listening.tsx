"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { reactAction, setSecondAction } from "@/app/actions";
import type { CommentView, Moment } from "@/lib/comments";
import { EMOJIS, type Heat } from "@/lib/reactions-shared";
import { clock, count } from "@/lib/format";
import { lcdClock } from "@/lib/lcd";
import type { Target } from "@/lib/spotify/links";
import { signIn } from "./SignIn";

// Spotify's iFrame API (embeds): plays the song on the page and reports where it is.
type Controller = {
  addListener(e: "playback_update", cb: (e: { data: { isPaused: boolean; position: number; duration: number } }) => void): void;
  seek(seconds: number): void;
  resume(): void;
  destroy(): void;
};
type IFrameAPI = { createController(el: HTMLElement, o: { uri: string; width: string; height: number }, cb: (c: Controller) => void): void };
declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: IFrameAPI) => void;
  }
}

let api: Promise<IFrameAPI> | null = null;
const loadApi = () =>
  (api ??= new Promise((resolve, reject) => {
    window.onSpotifyIframeApiReady = resolve;
    const s = document.createElement("script");
    s.src = "https://open.spotify.com/embed/iframe-api/v1";
    s.async = true;
    s.onerror = reject;
    document.body.appendChild(s);
  }));

type Player = {
  position: number;
  duration: number;
  playing: boolean;
  started: boolean;
  moments: Moment[];
  heat: Heat[];
  trackId: string;
  seek: (ms: number) => void;
  addMoment: (c: CommentView) => void;
  addReaction: (e: string, atMs: number) => void;
  say: (text: string) => void;
  attach: (el: HTMLDivElement | null) => void;
  failed: boolean;
};

const Ctx = createContext<Player | null>(null);
export const usePlayer = () => useContext(Ctx);

export function PlayerProvider({ target, moments: initial, heat: initialHeat = [], children }: { target: Target; moments: Moment[]; heat?: Heat[]; children: ReactNode }) {
  const [state, setState] = useState({ position: 0, duration: 0, playing: false, started: false });
  const [moments, setMoments] = useState(initial);
  const [heat, setHeat] = useState(initialHeat);
  const [toast, setToast] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const ctrl = useRef<Controller | null>(null);

  const attach = useCallback(
    (host: HTMLDivElement | null) => {
      if (!host) return;
      // The API replaces the element it's given, so hand it one React doesn't own.
      const el = document.createElement("div");
      host.appendChild(el);
      let cancelled = false;
      loadApi()
        .then((IFrame) =>
          IFrame.createController(el, { uri: `spotify:${target.type}:${target.id}`, width: "100%", height: 152 }, (c) => {
            if (cancelled) return c.destroy();
            ctrl.current = c;
            c.addListener("playback_update", ({ data }) =>
              setState((s) => ({ position: data.position, duration: data.duration || s.duration, playing: !data.isPaused, started: s.started || !data.isPaused })),
            );
          }),
        )
        .catch(() => setFailed(true));
      return () => {
        cancelled = true;
        ctrl.current?.destroy();
        ctrl.current = null;
        host.replaceChildren();
      };
    },
    [target.type, target.id],
  );

  const seek = useCallback((ms: number) => {
    ctrl.current?.seek(Math.floor(ms / 1000));
    ctrl.current?.resume();
  }, []);

  const addMoment = useCallback((c: CommentView) => {
    if (c.atMs != null) setMoments((m) => [...m, { id: c.id, body: c.body, handle: c.handle, likeCount: c.likeCount, atMs: c.atMs! }]);
  }, []);

  const addReaction = useCallback((e: string, atMs: number) => setHeat((h) => [...h, { s: Math.floor(atMs / 1000), e, n: 1 }]), []);

  const say = useCallback((text: string) => {
    setToast(text);
    setTimeout(() => setToast((t) => (t === text ? null : t)), 3500);
  }, []);

  return (
    <Ctx.Provider value={{ ...state, moments, heat, trackId: target.id, seek, addMoment, addReaction, say, attach, failed }}>
      {children}
      <p className="toast" role="status" aria-live="polite" hidden={!toast}>
        {toast}
      </p>
    </Ctx.Provider>
  );
}

export function PlayerSlot({ target, title }: { target: Target; title: string }) {
  const { failed, attach } = usePlayer()!;
  if (failed)
    return (
      <iframe
        className="player"
        src={`https://open.spotify.com/embed/${target.type}/${target.id}`}
        height={152}
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        title={`Spotify player for ${title}`}
      />
    );
  return <div className="player" ref={attach} />;
}

/** The song as a line, with a mark for every timestamped comment. */
export function Timeline() {
  const p = usePlayer()!;
  if (!p.moments.length && !p.heat.length && !p.started) return null;
  // shortcut: until playback reports the real length, estimate it from the latest moment.
  const length = p.duration || Math.max(0, ...p.moments.map((m) => m.atMs), ...p.heat.map((h) => h.s * 1000)) * 1.15 + 10_000;
  const most = Math.max(1, ...p.moments.map((m) => m.likeCount));
  // Reaction heatmap: 80 bins along the song, taller where more people reacted.
  const bins = new Array(80).fill(0);
  for (const h of p.heat) bins[Math.min(79, Math.floor(((h.s * 1000) / length) * 80))] += h.n;
  const peak = Math.max(1, ...bins);
  return (
    <div className="timeline" aria-label="Comments and reactions along the song">
      <div className="heat" aria-hidden>
        {bins.map((n, i) => (
          <span key={i} style={{ height: `${n ? 15 + 85 * (n / peak) : 0}%` }} />
        ))}
      </div>
      <div className="timeline-track">
        <div className="timeline-progress" style={{ width: `${Math.min(100, (p.position / length) * 100)}%` }} />
        {p.moments.map((m) => (
          <button
            key={m.id}
            className={m.atMs <= p.position ? "timeline-mark passed" : "timeline-mark"}
            style={{ left: `${Math.min(100, (m.atMs / length) * 100)}%`, ["--size" as string]: `${8 + 10 * Math.sqrt(m.likeCount / most)}px` }}
            title={`${clock(m.atMs)}  ${m.body}`}
            aria-label={`Play from ${clock(m.atMs)}: ${m.body}`}
            onClick={() => p.seek(m.atMs)}
          />
        ))}
      </div>
      <div className="timeline-times">
        <span>{clock(p.position)}</span>
        <span>{p.duration ? clock(p.duration) : count(p.moments.length, "moment")}</span>
      </div>
    </div>
  );
}

const WINDOW = 6000;

/** The comment for the moment that's playing now; before play, the most-liked comment. */
export function NowPlaying({ top }: { top: CommentView | null }) {
  const p = usePlayer()!;
  const [shown, setShown] = useState<Moment | null>(null);
  const live = p.started
    ? p.moments.filter((m) => m.atMs <= p.position && p.position - m.atMs < WINDOW).sort((a, b) => b.likeCount - a.likeCount || b.atMs - a.atMs)[0]
    : undefined;

  if (live && live.id !== shown?.id) setShown(live); // keep the last moment up until the next one arrives

  const c = p.started ? shown : top && { ...top, atMs: top.atMs ?? null };
  if (!c)
    return p.moments.length ? (
      <p className="now-hint">{p.started ? "Listening…" : "Press play. Comments surface at the second they were written about."}</p>
    ) : null;
  return (
    <figure className="now" key={c.id} aria-live="polite">
      <blockquote className={c.body.length > 140 ? "quote quote-long" : "quote"}>{c.body}</blockquote>
      <figcaption>
        <span>@{c.handle ?? "listener"}</span>
        {c.atMs != null && (
          <button className="stamp" onClick={() => p.seek(c.atMs!)}>
            {clock(c.atMs)}
          </button>
        )}
        <span className="sticker">{count(c.likeCount, "like")}</span>
      </figcaption>
      {!p.started && p.moments.length > 0 && <p className="now-hint">Press play. Comments surface at the second they were written about.</p>}
    </figure>
  );
}

/** The top of the display: whether it's playing, and the song's length once the player knows it. */
export function LcdStatus({ title }: { title: string }) {
  const p = usePlayer()!;
  return (
    <p className="lcd-top">
      <span className="lcd-label">{!p.started ? "PRESS PLAY" : p.playing ? "NOW PLAYING" : "PAUSED"}</span>
      <span className="lcd-title">{p.duration ? `${title.toUpperCase()}  ${lcdClock(p.duration)}` : title.toUpperCase()}</span>
    </p>
  );
}

/** Where the song is, in big dots. */
export function LcdClock() {
  const p = usePlayer()!;
  return (
    <p className="lcd-clock" aria-label={`Position ${clock(p.position)}`}>
      {lcdClock(p.position)}
    </p>
  );
}

/** The deck's big key: start a note pinned to the second that's playing. */
export function MarkButton() {
  const p = usePlayer()!;
  return (
    <button
      type="button"
      className="key-big"
      disabled={!p.started}
      onClick={() => {
        dispatchEvent(new CustomEvent("cuenote:mark", { detail: p.position }));
        document.querySelector(".composer")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }}
    >
      {p.started ? `Mark ${clock(p.position)}` : "Press play to mark a second"}
    </button>
  );
}

const KEY_LABELS: Record<string, string> = { "😭": "Felt it", "🔥": "Fire", "🫠": "Melted", "✨": "Spark" };

/** One-tap reactions at the second that's playing, and the ones others left floating up as the song reaches them. */
export function Reactions({ signedIn }: { signedIn: boolean }) {
  const p = usePlayer()!;
  const second = Math.floor(p.position / 1000);
  const floating = p.playing ? p.heat.filter((h) => h.s === second) : [];

  async function tap(e: string) {
    if (!signedIn) return signIn();
    const at = p.position;
    p.addReaction(e, at);
    const r = await reactAction(p.trackId, e, at);
    if (!r.ok) p.say(r.error);
    else if (r.alsoFelt) p.say(`${r.alsoFelt === 1 ? "1 person" : `${r.alsoFelt} people`} felt this at ${clock(at)} too`);
  }

  return (
    <div className="reactions">
      <div className="floats" aria-hidden>
        {floating.flatMap((h) =>
          Array.from({ length: Math.min(h.n, 3) }, (_, i) => (
            <span key={`${second}-${h.e}-${i}`} style={{ left: `${(EMOJIS.indexOf(h.e as (typeof EMOJIS)[number]) * 25 + 8 + i * 6) % 100}%`, animationDelay: `${i * 160}ms` }}>
              {h.e}
            </span>
          )),
        )}
      </div>
      <div className="reaction-bar" role="group" aria-label="React at this moment">
        {EMOJIS.map((e) => (
          <button key={e} type="button" className="key" disabled={!p.started} onClick={() => tap(e)} aria-label={`${KEY_LABELS[e]} at ${clock(p.position)}`}>
            <span className="key-emoji" aria-hidden>
              {e}
            </span>
            <span className="key-label">{KEY_LABELS[e]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** On a song you picked: tap the second that gets you. It goes on your story and counts toward your audio twin. */
export function MySecond({ initial }: { initial: number | null }) {
  const p = usePlayer()!;
  const [mine, setMine] = useState(initial);
  const [pending, setPending] = useState(false);

  async function save() {
    const at = Math.floor(p.position / 1000) * 1000;
    setPending(true);
    const r = await setSecondAction(p.trackId, at);
    setPending(false);
    if (!r.ok) return p.say(r.error);
    setMine(at);
    p.say(`Saved. ${clock(at)} is your second.`);
  }

  return (
    <div className="my-second-bar">
      <button type="button" className="button" disabled={!p.started || pending} onClick={save}>
        {p.started ? `${clock(p.position)} gets me` : "Press play first"}
      </button>
      {mine != null ? (
        <span>
          Your second:{" "}
          <button type="button" className="stamp" onClick={() => p.seek(mine)}>
            {clock(mine)}
          </button>
        </span>
      ) : (
        <span className="muted">Which second of this song gets you? Tap it as it plays.</span>
      )}
    </div>
  );
}

/**
 * Scroll through the song: a tall section where scroll position is song time. The clock counts up as you go
 * (after Monet 100's scroll counter), the cover pulls back from a close-up (after Rebellion Records), and the
 * note written nearest each second surfaces as you pass it. "Play from" jumps the real player there.
 */
export function SongScroll({ cover }: { cover: string | null }) {
  const p = usePlayer()!;
  const ref = useRef<HTMLElement>(null);
  const [sec, setSec] = useState(0);
  const last = Math.max(0, ...p.moments.map((m) => m.atMs), ...p.heat.map((h) => h.s * 1000));
  const total = Math.max(60, Math.round((p.duration || last + 20_000) / 1000));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      if (!still) el.style.setProperty("--p", progress.toFixed(4));
      setSec(Math.round(progress * total));
    };
    const onScroll = () => (frame ||= requestAnimationFrame(update));
    update();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [total]);

  // The best-liked note within 4 seconds of where you are, and what people tapped right around here.
  const near = p.moments.filter((m) => Math.abs(m.atMs / 1000 - sec) <= 4).sort((a, b) => b.likeCount - a.likeCount)[0];
  const felt = Object.entries(
    p.heat.filter((h) => Math.abs(h.s - sec) <= 2).reduce<Record<string, number>>((acc, h) => ({ ...acc, [h.e]: (acc[h.e] ?? 0) + h.n }), {}),
  );
  const peak = Math.max(1, ...p.heat.map((h) => h.n));

  return (
    <section ref={ref} className="song-scroll" style={{ height: `${Math.min(420, 120 + total)}vh` }} aria-label="Scroll through the song">
      <div className="song-scroll-stage">
        {cover && <img className="song-scroll-cover" src={cover} alt="" aria-hidden />}
        <p className="song-scroll-label muted">Scroll through the song</p>
        <div className="song-scroll-clock" aria-live="off">
          {clock(sec * 1000)}
          <span className="muted"> / {clock(total * 1000)}</span>
        </div>
        <ol className="song-scroll-rail" aria-hidden>
          {p.moments.map((m) => (
            <li key={m.id} style={{ top: `${(m.atMs / 1000 / total) * 100}%` }} />
          ))}
          {p.heat.map((h, i) => (
            <li key={`h${i}`} className="heat" style={{ top: `${(h.s / total) * 100}%`, opacity: 0.25 + (0.75 * h.n) / peak }} />
          ))}
        </ol>
        <div className="song-scroll-now">
          {near ? (
            <blockquote key={near.id}>
              “{near.body}”<cite>@{near.handle ?? "listener"} at {clock(near.atMs)}</cite>
            </blockquote>
          ) : (
            <p className="muted">Nothing written at {clock(sec * 1000)} yet.</p>
          )}
          {felt.length > 0 && (
            <p className="song-scroll-felt" key={sec}>
              {felt.map(([e, n]) => `${e} ${n}`).join("   ")}
            </p>
          )}
          <button type="button" className="button quiet-inline" onClick={() => p.seek(sec * 1000)}>
            Play from {clock(sec * 1000)}
          </button>
        </div>
      </div>
    </section>
  );
}
