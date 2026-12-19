import { sql } from "drizzle-orm";
import { db, rowsOf } from "./db";
import { search } from "./spotify/cached";
import type { Hit } from "./spotify/search";

// Apple Music's public most-played charts: official, keyless, refreshed daily. There is no worldwide feed, so we
// combine ten of the biggest markets. Spotify no longer offers its charts to apps on our tier.
const STORES = ["us", "gb", "in", "br", "mx", "de", "fr", "jp", "ca", "au"];
const feed = (store: string, kind: Kind) => `https://rss.marketingtools.apple.com/api/v2/${store}/music/most-played/25/${kind}.json`;

type Kind = "albums" | "songs";
type Entry = { name: string; artistName: string };
export type ChartItem = { id: string; title: string; image: string | null; rank: number };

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
 * The Spotify album or song that is this chart entry: the same title at its core, by a shared artist. A title that only starts
 * the same ("Dhurandhar" vs "Dhurandhar The Revenge") counts only with a shared artist, and a compilation only on an exact title.
 */
export function matchHit(name: string, artist: string, hits: Hit[]): Hit | null {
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

/** One worldwide ranking from several stores' charts: a title scores 26 minus its rank in each store it charts in. */
export function combine(charts: Entry[][]): Entry[] {
  const score = new Map<string, { entry: Entry; points: number }>();
  for (const chart of charts)
    chart.slice(0, 25).forEach((entry, i) => {
      const key = `${core(entry.name)}|${entry.artistName.toLowerCase().split(/,|&/)[0].trim()}`;
      const s = score.get(key) ?? { entry, points: 0 };
      s.points += 25 - i;
      score.set(key, s);
    });
  return [...score.values()].sort((a, b) => b.points - a.points).map((s) => s.entry);
}

const FRESH_HOURS = 6;

/**
 * The stored chart, read instantly, and whether it's due a refresh (missing or older than FRESH_HOURS). Pages never
 * fetch charts themselves: when it's stale they render <ChartRefresh />, whose request refreshes it in the background.
 */
export async function storedChart(kind: Kind, limit = 12): Promise<{ items: ChartItem[]; stale: boolean }> {
  const [row] = rowsOf<{ items: ChartItem[]; stale: boolean }>(
    await db.execute(sql`select items, fetched_at < now() - make_interval(hours => ${FRESH_HOURS}) as stale from charts where kind = ${kind}`),
  );
  return { items: (row?.items ?? []).slice(0, limit), stale: !row || row.stale };
}

/** Refreshes whichever charts are stale. Safe to call often: each refresh is claimed by one caller at a time. */
export async function refreshStaleCharts() {
  for (const kind of ["albums", "songs"] as const) await refreshChart(kind);
}

async function refreshChart(kind: Kind) {
  // Claim the refresh by moving fetched_at to now: concurrent requests see it fresh and skip.
  const claimed = rowsOf(
    await db.execute(sql`insert into charts (kind) values (${kind})
      on conflict (kind) do update set fetched_at = now()
      where charts.fetched_at < now() - make_interval(hours => ${FRESH_HOURS}) returning kind`),
  );
  if (!claimed.length) return;
  const items = await fetchChart(kind, 12);
  if (items.length >= 4) await db.execute(sql`update charts set items = ${JSON.stringify(items)}::jsonb, fetched_at = now() where kind = ${kind}`);
  // Too little came back: keep the old chart and try again in ten minutes.
  else await db.execute(sql`update charts set fetched_at = now() - make_interval(hours => ${FRESH_HOURS}) + interval '10 minutes' where kind = ${kind}`);
}

/** This week's most-played albums or songs worldwide, found on Spotify, in chart order. Slow: call only in the background. */
async function fetchChart(kind: Kind, limit: number): Promise<ChartItem[]> {
  // One store at a time, spaced out, backing off on refusals: Apple turns away bursts (about a dozen requests in a
  // few seconds), and a chart missing big markets isn't worldwide.
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const charts: Entry[][] = [];
  for (const store of STORES) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const res = await fetch(feed(store, kind), { signal: AbortSignal.timeout(5000) });
        if (res.ok) {
          const results = ((await res.json())?.feed?.results ?? []) as Entry[];
          if (results.length) charts.push(results);
          break;
        }
      } catch {}
      await pause(2000 * attempt);
    }
    await pause(300);
  }
  // A chart missing big markets isn't worldwide: better to keep the last good one.
  if (charts.length < STORES.length - 2) {
    console.warn(`chart ${kind}: only ${charts.length} of ${STORES.length} stores answered`);
    return [];
  }
  const entries = combine(charts);
  // A few searches at a time, stopping once there are enough: Spotify rate-limits bursts.
  const found: ChartItem[] = [];
  for (let i = 0; i < Math.min(entries.length, limit + 6) && found.length < limit; i += 3) {
    const batch = await Promise.all(
      entries.slice(i, i + 3).map(async (e, j) => {
        const r = await search(`${core(e.name)} ${e.artistName.split(/,|&/)[0]}`);
        const hit = r.ok ? matchHit(e.name, e.artistName, kind === "albums" ? r.albums : r.tracks) : null;
        if (!hit) console.warn(`chart ${kind}: no Spotify match for "${e.name}" by ${e.artistName}`, r.ok ? (kind === "albums" ? r.albums : r.tracks).slice(0, 3).map((h) => `${h.name} / ${h.artists}`) : r.reason);
        return hit && { id: hit.id, title: hit.name, image: hit.image, rank: i + j + 1 };
      }),
    );
    found.push(...batch.filter((a): a is ChartItem => !!a));
  }
  return found.slice(0, limit);
}
