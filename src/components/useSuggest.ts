"use client";

import { useEffect, useState, type KeyboardEvent } from "react";
import type { Hit } from "@/lib/spotify/search";

export type Suggestion = Hit & { type: "track" | "album" };

/** Debounced Spotify suggestions for a search box, with arrow-key and Enter handling. */
export function useSuggest(q: string, { albums = false, onPick }: { albums?: boolean; onPick: (s: Suggestion) => void }) {
  const [result, setResult] = useState<{ for: string; items: Suggestion[] }>({ for: "", items: [] });
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const query = q.trim();
  const ready = query.length >= 2 && !/spotify\.com|^spotify:/i.test(query);

  useEffect(() => {
    if (!ready) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(query)}${albums ? "&albums=1" : ""}`, { signal: ctrl.signal });
        const r: { tracks: Hit[]; albums: Hit[] } = await res.json();
        setResult({ for: query, items: [...r.tracks.map((h) => ({ ...h, type: "track" as const })), ...r.albums.map((h) => ({ ...h, type: "album" as const }))] });
        setActive(-1);
      } catch {
        if (!ctrl.signal.aborted) setResult({ for: query, items: [] });
      }
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort(); // a newer keystroke owns the list
    };
  }, [query, ready, albums]);

  // Only ever show results for what's in the box now, so nothing stale can be picked.
  const items = ready && open && result.for === query ? result.items : [];
  const loading = ready && open && result.for !== query;

  const pick = (s: Suggestion) => {
    setActive(-1);
    onPick(s);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") return setOpen(false);
    if (!items.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      // -1 is "back in the text box"; wraps at both ends.
      setActive((a) => {
        const next = a + step;
        return next < -1 ? items.length - 1 : next >= items.length ? -1 : next;
      });
    } else if (e.key === "Enter" && active >= 0 && active < items.length) {
      e.preventDefault();
      pick(items[active]);
    }
  };

  return { items, loading, active, setActive, pick, onKeyDown, open: () => setOpen(true), close: () => setOpen(false) };
}
