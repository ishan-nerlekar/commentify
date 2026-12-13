import { and, eq, inArray, sql } from "drizzle-orm";
import { rowsOf, type DB } from "./db";
import { user, waves } from "./db/schema";
import { tasteMatch, type Match } from "./match";
import { getPicks, type Pick } from "./picks";
import { userMoments } from "./reactions";

export type Twin = Match & { id: string; handle: string; image: string | null; picks: Pick[]; wavedAtMe: boolean; iWaved: boolean };

/** A side for tasteMatch: picks, plus the seconds this person marked (their picks' seconds, reactions, timestamped comments). */
async function sideOf(db: DB, userId: string) {
  const [picks, moments] = await Promise.all([getPicks(db, userId), userMoments(db, userId)]);
  const own = picks.filter((p) => p.atMs != null).map((p) => ({ trackId: p.trackId, atMs: p.atMs! }));
  return { picks, moments: [...own, ...moments] };
}

/**
 * Your closest ears on Cuenote: people with a handle who share at least one song or artist,
 * pre-ranked in SQL, then scored exactly with tasteMatch. Null until someone overlaps.
 */
export async function findTwin(db: DB, userId: string): Promise<Twin | null> {
  // shortcut: rough SQL pre-rank keeps 25 candidates; fine to thousands of users, revisit with a materialised table beyond that.
  const candidates = rowsOf<{ id: string }>(
    await db.execute(sql`
      with mine as (select track_id, artists from picks where user_id = ${userId}),
           my_artists as (select distinct trim(lower(a)) as a from mine, unnest(string_to_array(artists, ',')) a where trim(a) <> ''),
           theirs as (
             select p.user_id,
                    count(*) filter (where p.track_id in (select track_id from mine)) as tracks,
                    count(distinct trim(lower(a))) filter (where trim(lower(a)) in (select a from my_artists)) as artists
             from picks p left join lateral unnest(string_to_array(p.artists, ',')) a on true
             where p.user_id <> ${userId}
             group by p.user_id)
      select t.user_id as id from theirs t join "user" u on u.id = t.user_id
      where u.handle is not null and (t.tracks > 0 or t.artists > 0)
      order by t.tracks * 22 + t.artists * 12 desc, t.user_id limit 25`),
  );
  if (!candidates.length) return null;
  const me = await sideOf(db, userId);
  const scored = await Promise.all(candidates.map(async (c) => ({ id: c.id, side: await sideOf(db, c.id) })));
  const best = scored.map((c) => ({ ...c, m: tasteMatch(me, c.side) })).sort((a, b) => b.m.score - a.m.score || a.id.localeCompare(b.id))[0];
  const [u] = await db.select({ handle: user.handle, image: user.image }).from(user).where(eq(user.id, best.id));
  const w = await waveState(db, userId, best.id);
  return { ...best.m, id: best.id, handle: u.handle!, image: u.image, picks: best.side.picks, ...w };
}

async function waveState(db: DB, me: string, them: string) {
  const rows = await db
    .select({ from: waves.fromUser })
    .from(waves)
    .where(sql`(${waves.fromUser} = ${me} and ${waves.toUser} = ${them}) or (${waves.fromUser} = ${them} and ${waves.toUser} = ${me})`);
  return { iWaved: rows.some((r) => r.from === me), wavedAtMe: rows.some((r) => r.from === them) };
}

/** Wave at someone. Returns whether they had already waved back. */
export async function wave(db: DB, from: string, toHandle: string): Promise<{ ok: true; mutual: boolean } | { ok: false; error: string }> {
  const [to] = await db.select({ id: user.id }).from(user).where(eq(user.handle, String(toHandle ?? "").toLowerCase()));
  if (!to || to.id === from) return { ok: false, error: "Can't find that person." };
  const recent = rowsOf<{ n: number }>(await db.execute(sql`select count(*)::int as n from waves where from_user = ${from} and created_at > now() - interval '1 day'`));
  if ((recent[0]?.n ?? 0) >= 30) return { ok: false, error: "That's a lot of waves for one day. Try again tomorrow." };
  await db.insert(waves).values({ fromUser: from, toUser: to.id }).onConflictDoNothing();
  return { ok: true, mutual: (await waveState(db, from, to.id)).wavedAtMe };
}

/** People who waved at you, newest first, and whether you waved back. */
export async function wavesFor(db: DB, userId: string, limit = 12) {
  const rows = await db
    .select({ id: user.id, handle: user.handle, at: waves.createdAt })
    .from(waves)
    .innerJoin(user, eq(user.id, waves.fromUser))
    .where(eq(waves.toUser, userId))
    .orderBy(sql`${waves.createdAt} desc`)
    .limit(limit);
  if (!rows.length) return [];
  const back = new Set(
    (await db.select({ to: waves.toUser }).from(waves).where(and(eq(waves.fromUser, userId), inArray(waves.toUser, rows.map((r) => r.id))))).map((r) => r.to),
  );
  return rows.filter((r) => r.handle).map((r) => ({ handle: r.handle!, mutual: back.has(r.id) }));
}
