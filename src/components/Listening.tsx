"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import type { CommentView, Moment } from "@/lib/comments";
import { clock, count } from "@/lib/format";
import type { Target } from "@/lib/spotify/links";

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
  seek: (ms: number) => void;
  addMoment: (c: CommentView) => void;
  attach: (el: HTMLDivElement | null) => void;
  failed: boolean;
};

const Ctx = createContext<Player | null>(null);
export const usePlayer = () => useContext(Ctx);

export function PlayerProvider({ target, moments: initial, children }: { target: Target; moments: Moment[]; children: ReactNode }) {
  const [state, setState] = useState({ position: 0, duration: 0, playing: false, started: false });
  const [moments, setMoments] = useState(initial);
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

  return <Ctx.Provider value={{ ...state, moments, seek, addMoment, attach, failed }}>{children}</Ctx.Provider>;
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
  if (!p.moments.length) return null;
  // shortcut: until playback reports the real length, estimate it from the latest moment.
  const length = p.duration || Math.max(...p.moments.map((m) => m.atMs)) * 1.15 + 10_000;
  const most = Math.max(1, ...p.moments.map((m) => m.likeCount));
  return (
    <div className="timeline" aria-label="Comments along the song">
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
