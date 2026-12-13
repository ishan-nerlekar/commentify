"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { savePicksAction, searchSongs } from "@/app/actions";
import { ensureGuest } from "@/lib/auth-client";
import type { Hit } from "@/lib/spotify/search";

export type Picked = Pick<Hit, "id" | "name" | "artists" | "image">;

/** "Pick 3 songs you'd play on repeat": search as you type, tap to fill three slots. */
export function SongPicker({ initial = [], onDone }: { initial?: Picked[]; onDone?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [chosen, setChosen] = useState<Picked[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();

  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(() => searchSongs(q).then(setHits), 250);
    return () => clearTimeout(t);
  }, [q]);

  const toggle = (h: Picked) =>
    setChosen((c) => (c.some((x) => x.id === h.id) ? c.filter((x) => x.id !== h.id) : c.length < 3 ? [...c, h] : c));

  const save = () =>
    start(async () => {
      await ensureGuest();
      const r = await savePicksAction(chosen.map((c) => ({ trackId: c.id, artists: c.artists })));
      if (!r.ok) return setError(r.error);
      onDone?.();
      router.refresh();
    });

  return (
    <div className="picker">
      <ol className="slots" aria-label="Your three songs">
        {[0, 1, 2].map((i) => {
          const c = chosen[i];
          return (
            <li key={i} className={c ? "slot filled" : "slot"}>
              {c ? (
                <button type="button" onClick={() => toggle(c)} aria-label={`Remove ${c.name}`}>
                  {c.image ? <img src={c.image} alt="" /> : <span className="cover-blank" />}
                  <span className="slot-name">{c.name}</span>
                </button>
              ) : (
                <span className="slot-empty">{i + 1}</span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="search">
        <label htmlFor="pick-q" className="visually-hidden">
          Search for a song
        </label>
        <input id="pick-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a song you love" autoComplete="off" maxLength={250} />
        <button type="button" className="button" disabled={!chosen.length || saving} onClick={save}>
          {saving ? "Saving…" : chosen.length === 3 ? "These are my 3" : `Save (${chosen.length}/3)`}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {q.trim().length >= 2 && hits.length > 0 && (
        <ul className="pick-hits">
          {hits.map((h) => {
            const on = chosen.some((c) => c.id === h.id);
            return (
              <li key={h.id}>
                <button type="button" className={on ? "hit on" : "hit"} aria-pressed={on} onClick={() => toggle(h)} disabled={!on && chosen.length === 3}>
                  {h.image ? <img src={h.image} alt="" width={56} height={56} /> : <span className="cover-blank" />}
                  <span>
                    <strong>{h.name}</strong>
                    <span className="muted">{h.artists}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
