import { cacheLife } from "next/cache";
import { search } from "./spotify/cached";
import type { Hit } from "./spotify/search";

// Apple Music's public most-played albums chart for India: official, keyless, refreshed daily.
// Spotify no longer offers its charts to apps on our tier.
const FEED = "https://rss.marketingtools.apple.com/api/v2/in/music/most-played/25/albums.json";

export type ChartAlbum = { id: string; title: string; image: string | null; rank: number };

/** "Jailer 2 (Original Motion Picture Soundtrack)" and "AUJLA SZN 1 - EP" → "jailer 2", "aujla szn 1". */
const core = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .replace(/\s+-\s+(ep|single)$/, "")
    .replace(/[^\p{L}\p{N} ]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * The Spotify album that is this chart entry: the same title at its core, by a shared artist. A title that only starts
 * the same ("Dhurandhar" vs "Dhurandhar The Revenge") counts only with a shared artist, and a compilation only on an exact title.
 */
export function matchAlbum(name: string, artist: string, hits: Hit[]): Hit | null {
  const want = core(name);
  if (!want) return null;
  const various = artist === "Various Artists";
  const artists = artist.toLowerCase().split(/,|&/).map((a) => a.trim()).filter(Boolean);
  const shares = (h: Hit) => artists.some((a) => h.artists.toLowerCase().includes(a));
  const exact = hits.filter((h) => core(h.name) === want);
  return (
    exact.find((h) => various || shares(h)) ??
    (various ? null : hits.find((h) => shares(h) && (core(h.name).startsWith(want) || want.startsWith(core(h.name))))) ??
    null
  );
}

/** This week's most-played albums in India, found on Spotify, in chart order. Empty if the chart can't be read. */
export async function topAlbums(limit = 12): Promise<ChartAlbum[]> {
  "use cache";
  let entries: { name: string; artistName: string }[] = [];
  try {
    const res = await fetch(FEED);
    if (res.ok) entries = (await res.json())?.feed?.results ?? [];
  } catch {}
  if (!entries.length) {
    cacheLife({ stale: 30, revalidate: 60, expire: 120 }); // try again soon
    return [];
  }
  cacheLife("hours");
  const found = await Promise.all(
    entries.slice(0, limit + 6).map(async (e, i) => {
      const r = await search(`${core(e.name)} ${e.artistName.split(/,|&/)[0]}`);
      const hit = r.ok ? matchAlbum(e.name, e.artistName, r.albums) : null;
      return hit && { id: hit.id, title: hit.name, image: hit.image, rank: i + 1 };
    }),
  );
  return found.filter((a): a is ChartAlbum => !!a).slice(0, limit);
}
