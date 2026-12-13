import type { DeckTrack } from "@/components/Deck";
import { db } from "./db";
import { hottestMoments } from "./picks";
import { getItem } from "./spotify/cached";

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/**
 * What the deck shows for each song: the owner's own second if they marked one, else the song's most-liked
 * timestamped note, else an empty display that asks for the first note.
 */
export async function deckTracks(songs: { trackId: string; atMs?: number | null }[], whose: "YOUR" | "THEIR" | null = null): Promise<DeckTrack[]> {
  const ids = songs.map((s) => s.trackId);
  const [items, moments] = await Promise.all([Promise.all(ids.map((id) => getItem("track", id))), hottestMoments(db, ids)]);
  return songs.map((s, i) => {
    const m = moments[s.trackId];
    const own = whose && s.atMs != null ? s.atMs : null;
    return {
      id: s.trackId,
      title: items[i]?.title ?? "Untitled",
      cover: items[i]?.thumbnail ?? null,
      atMs: own ?? m?.atMs ?? null,
      label: own != null ? `${whose} SECOND` : m ? "HOT AT" : "NO NOTES YET",
      note: m ? `“${clip(m.body, 64)}”` : "Be the first to leave a note.",
    };
  });
}
