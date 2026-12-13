"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSuggest } from "./useSuggest";

/** "Find any song": suggestions as you type; Enter with nothing highlighted shows full results (or follows a pasted link). */
export function SongSearch({ q: initial }: { q: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const s = useSuggest(q, { albums: true, onPick: (h) => router.push(`/${h.type}/${h.id}`) });

  return (
    <form className="search suggest" action="/" role="search" onSubmit={s.close}>
      <label htmlFor="q" className="visually-hidden">
        Search a song or album, or paste a Spotify link
      </label>
      <input
        id="q"
        name="q"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          s.open();
        }}
        onFocus={s.open}
        onBlur={() => setTimeout(s.close, 150)}
        onKeyDown={s.onKeyDown}
        role="combobox"
        aria-expanded={s.items.length > 0}
        aria-controls="q-list"
        aria-autocomplete="list"
        aria-activedescendant={s.active >= 0 ? `q-${s.active}` : undefined}
        aria-busy={s.loading}
        placeholder="Search a song or paste a Spotify link"
        autoComplete="off"
        maxLength={250}
      />
      <button className="button">Search</button>
      {s.loading && (
        <p className="suggestions muted suggest-status" role="status">
          Searching…
        </p>
      )}
      {s.items.length > 0 && (
        <ul className="suggestions" id="q-list" role="listbox" aria-label="Suggestions">
          {s.items.map((h, i) => (
            <li
              key={`${h.type}-${h.id}`}
              id={`q-${i}`}
              role="option"
              aria-selected={i === s.active}
              className={i === s.active ? "hit active" : "hit"}
              onMouseEnter={() => s.setActive(i)}
              onMouseDown={(e) => {
                e.preventDefault(); // keep focus so blur doesn't close the list first
                s.pick(h);
              }}
            >
              {h.image ? <img src={h.image} alt="" width={44} height={44} /> : <span className="cover-blank" />}
              <span>
                <strong>{h.name}</strong>
                <span className="muted">
                  {h.type === "album" ? "Album, " : ""}
                  {h.artists}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
