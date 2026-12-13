import { cacheLife } from "next/cache";
import { fetchOEmbed, type Item } from "./oembed";
import { searchSpotify, type SearchResult } from "./search";
import type { TargetType } from "./links";

// Failures are cached for a minute only: long enough to spare Spotify a stampede, short enough to recover.
const briefly = { stale: 30, revalidate: 60, expire: 120 };

export async function getItem(type: TargetType, id: string): Promise<Item | null> {
  "use cache";
  const item = await fetchOEmbed({ type, id });
  if (item) cacheLife("hours");
  else cacheLife(briefly);
  return item;
}

export async function search(q: string): Promise<SearchResult> {
  "use cache";
  const r = await searchSpotify(q.trim().toLowerCase());
  if (r.ok) cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  else cacheLife(briefly);
  return r;
}
