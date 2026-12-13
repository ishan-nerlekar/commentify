"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import { suggest } from "@/app/actions";
import type { Hit } from "@/lib/spotify/search";

export type Suggestion = Hit & { type: "track" | "album" };

/** Debounced Spotify suggestions for a search box, with arrow-key and Enter handling. */
export function useSuggest(q: string, { albums = false, onPick }: { albums?: boolean; onPick: (s: Suggestion) => void }) {
  const [items, setItems] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const query = q.trim();
  const ready = query.length >= 2 && !/spotify\.com|^spotify:/i.test(query);

  useEffect(() => {
    if (!ready) return;
    let stale = false;
    const t = setTimeout(() => {
      setLoading(true);
      suggest(query, albums)
        .then((r) => {
          if (stale) return; // a newer keystroke owns the list
          setItems([...r.tracks.map((h) => ({ ...h, type: "track" as const })), ...r.albums.map((h) => ({ ...h, type: "album" as const }))]);
          setActive(-1);
        })
        .catch(() => !stale && setItems([]))
        .finally(() => !stale && setLoading(false));
    }, 200);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [query, ready, albums]);

  const shown = ready && open ? items : [];

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") return setOpen(false);
    if (!shown.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      // -1 is "back in the text box"; wraps at both ends.
      setActive((a) => {
        const next = a + step;
        return next < -1 ? shown.length - 1 : next >= shown.length ? -1 : next;
      });
    } else if (e.key === "Enter" && active >= 0 && active < shown.length) {
      e.preventDefault();
      onPick(shown[active]);
    }
  };

  return { items: shown, loading: ready && loading, active, setActive, onKeyDown, open: () => setOpen(true), close: () => setOpen(false) };
}
