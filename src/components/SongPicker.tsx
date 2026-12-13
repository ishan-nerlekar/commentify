"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { savePicksAction } from "@/app/actions";
import { ensureGuest } from "@/lib/auth-client";
import type { Hit } from "@/lib/spotify/search";
import { useSuggest } from "./useSuggest";

export type Picked = Pick<Hit, "id" | "name" | "artists" | "image">;

/** "Pick 4 songs you'd play on repeat": search as you type, tap to fill four slots. */
export function SongPicker({ initial = [], onDone }: { initial?: Picked[]; onDone?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [chosen, setChosen] = useState<Picked[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();

  const toggle = (h: Picked) =>
    setChosen((c) => (c.some((x) => x.id === h.id) ? c.filter((x) => x.id !== h.id) : c.length < 4 ? [...c, h] : c));
  const pick = (h: Picked) => {
    const adding = !chosen.some((c) => c.id === h.id) && chosen.length < 4;
    toggle(h);
    if (adding && chosen.length < 3) setQ(""); // clear the box for the next song
  };
  const s = useSuggest(q, { onPick: pick });
  const hits = s.items;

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
      <ol className="slots" aria-label="Your four songs">
        {[0, 1, 2, 3].map((i) => {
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
        <input
          id="pick-q"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            s.open();
          }}
          onFocus={s.open}
          onKeyDown={s.onKeyDown}
          role="combobox"
          aria-expanded={hits.length > 0}
          aria-controls="pick-list"
          aria-autocomplete="list"
          aria-activedescendant={s.active >= 0 ? `pick-${s.active}` : undefined}
          aria-busy={s.loading}
          placeholder="Search a song you love"
          autoComplete="off"
          maxLength={250}
        />
        <button type="button" className="button" disabled={!chosen.length || saving} onClick={save}>
          {saving ? "Saving…" : chosen.length === 4 ? "These are my 4" : `Save (${chosen.length}/4)`}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {s.loading && <p className="muted suggest-status">Searching…</p>}
      {hits.length > 0 && (
        <ul className="pick-hits" id="pick-list" role="listbox" aria-label="Songs">
          {hits.map((h, i) => {
            const on = chosen.some((c) => c.id === h.id);
            return (
              <li key={h.id} id={`pick-${i}`} role="option" aria-selected={on}>
                <button
                  type="button"
                  tabIndex={-1}
                  className={`hit${on ? " on" : ""}${i === s.active ? " active" : ""}`}
                  onMouseEnter={() => s.setActive(i)}
                  onClick={() => s.pick(h)}
                  disabled={!on && chosen.length === 4}
                >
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
