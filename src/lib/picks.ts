import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import { rowsOf, type DB } from "./db";
import { comments, picks, songOfDay, user } from "./db/schema";
import { moment } from "./comments";
import { isSpotifyId } from "./spotify/links";

export type Pick = { trackId: string; artists: string; atMs?: number | null };
export type Moment = { atMs: number; body: string; likeCount: number };

export const today = () => new Date().toISOString().slice(0, 10);

/** Replaces someone's picks with 1 to 4 distinct songs. */
export async function savePicks(db: DB, userId: string, input: Pick[]): Promise<{ ok: true } | { ok: false; error: string }> {
  const clean = input
    .filter((p) => isSpotifyId(p?.trackId))
    .map((p) => ({ trackId: p.trackId, artists: String(p.artists ?? "").slice(0, 200) }))
    .filter((p, i, all) => all.findIndex((q) => q.trackId === p.trackId) === i);
  if (clean.length < 1 || clean.length > 4 || clean.length !== input.length) return { ok: false, error: "Pick up to four different songs." };
  // Songs that stay keep the second you set for them.
  const kept = new Map((await getPicks(db, userId)).map((p) => [p.trackId, p.atMs ?? null]));
  await db.delete(picks).where(eq(picks.userId, userId));
  await db.insert(picks).values(clean.map((p, position) => ({ userId, position, ...p, atMs: kept.get(p.trackId) ?? null })));
  return { ok: true };
}

/** "The second that gets me": only on a song you picked. */
export async function setSecond(db: DB, userId: string, trackId: string, atMs: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const at = moment(atMs);
  if (at === null || !isSpotifyId(trackId)) return { ok: false, error: "That second didn't register. Try again." };
  const done = await db
    .update(picks)
    .set({ atMs: at })
    .where(and(eq(picks.userId, userId), eq(picks.trackId, trackId)))
    .returning({ trackId: picks.trackId });
  return done.length ? { ok: true } : { ok: false, error: "Pick this song as one of your 4 first." };
}

export async function getPicks(db: DB, userId: string): Promise<Pick[]> {
  return db.select({ trackId: picks.trackId, artists: picks.artists, atMs: picks.atMs }).from(picks).where(eq(picks.userId, userId)).orderBy(asc(picks.position));
}

export async function profileByHandle(db: DB, handle: string) {
  const [u] = await db.select({ id: user.id, handle: user.handle, image: user.image }).from(user).where(eq(user.handle, handle.toLowerCase()));
  return u ? { ...u, picks: await getPicks(db, u.id) } : null;
}

/** Songs picked by people who share at least one pick with this person, most shared first. */
export async function alsoPicked(db: DB, userId: string, limit = 6): Promise<{ trackId: string; count: number }[]> {
  return rowsOf<{ trackId: string; count: number }>(
    await db.execute(sql`
      with mine as (select track_id from picks where user_id = ${userId}),
           peers as (select distinct user_id from picks where track_id in (select track_id from mine) and user_id <> ${userId})
      select track_id as "trackId", count(*)::int as count from picks
      where user_id in (select user_id from peers) and track_id not in (select track_id from mine)
      group by track_id order by count desc, track_id limit ${limit}`),
  );
}

/** The most-liked timestamped comment on each song, if it has one. */
export async function hottestMoments(db: DB, trackIds: string[]): Promise<Record<string, Moment>> {
  if (!trackIds.length) return {};
  const rows = await db
    .selectDistinctOn([comments.targetId], { trackId: comments.targetId, atMs: comments.atMs, body: comments.body, likeCount: comments.likeCount })
    .from(comments)
    .where(and(eq(comments.targetType, "track"), isNotNull(comments.atMs), sql`${comments.targetId} in ${trackIds}`))
    .orderBy(comments.targetId, desc(comments.likeCount), desc(comments.createdAt));
  return Object.fromEntries(rows.map((r) => [r.trackId, { atMs: r.atMs!, body: r.body, likeCount: r.likeCount }]));
}

/** Today's song: an admin's choice if set, else rotated daily through the most-picked songs. */
export async function songOfTheDay(db: DB, day = today()): Promise<string | null> {
  const [chosen] = await db.select({ trackId: songOfDay.trackId }).from(songOfDay).where(eq(songOfDay.day, day));
  if (chosen) return chosen.trackId;
  const candidates = rowsOf<{ trackId: string }>(
    await db.execute(sql`
      select track_id as "trackId" from (
        select track_id, count(*) as n from picks group by track_id
        union all
        select target_id, count(*) from comments where target_type = 'track' group by target_id
      ) t group by track_id order by sum(n) desc, track_id limit 30`),
  );
  if (!candidates.length) return null;
  const dayNumber = Math.floor(Date.parse(day) / 86_400_000);
  return candidates[dayNumber % candidates.length].trackId;
}

export async function setSongOfTheDay(db: DB, trackId: string, day = today()) {
  if (!isSpotifyId(trackId)) return false;
  await db.insert(songOfDay).values({ day, trackId }).onConflictDoUpdate({ target: songOfDay.day, set: { trackId } });
  return true;
}
