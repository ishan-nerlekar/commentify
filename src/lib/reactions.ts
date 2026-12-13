import { and, eq, gt, sql } from "drizzle-orm";
import { rowsOf, type DB } from "./db";
import { reactions } from "./db/schema";
import { moment } from "./comments";
import { isSpotifyId } from "./spotify/links";

import { EMOJIS, type Heat } from "./reactions-shared";
export { EMOJIS, type Heat };

const NEAR_MS = 3000;

/** Drops an emoji at a second of a song. Returns how many other people marked the same moment. */
export async function react(
  db: DB,
  userId: string,
  trackId: string,
  emoji: string,
  atMs: number,
): Promise<{ ok: true; alsoFelt: number } | { ok: false; error: string }> {
  const at = moment(atMs);
  if (!isSpotifyId(trackId) || at === null || !(EMOJIS as readonly string[]).includes(emoji)) return { ok: false, error: "That reaction didn't work." };
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(reactions)
    .where(and(eq(reactions.userId, userId), gt(reactions.createdAt, sql`now() - interval '1 minute'`)));
  if (n >= 30) return { ok: false, error: "Easy there. Try again in a minute." };
  await db.insert(reactions).values({ trackId, userId, emoji, atMs: at });
  return { ok: true, alsoFelt: await alsoFelt(db, trackId, at, userId) };
}

/** Reaction counts per second and emoji, for the timeline heatmap and floating emoji. */
export async function reactionHeat(db: DB, trackId: string): Promise<Heat[]> {
  return rowsOf<Heat>(
    await db.execute(sql`
      select (at_ms / 1000)::int as s, emoji as e, count(*)::int as n
      from reactions where track_id = ${trackId}
      group by 1, 2 order by 1 limit 3000`),
  );
}

/** Other people who reacted or commented within a few seconds of this moment. */
export async function alsoFelt(db: DB, trackId: string, atMs: number, userId: string): Promise<number> {
  const [row] = rowsOf<{ n: number }>(
    await db.execute(sql`
      select count(distinct user_id)::int as n from (
        select user_id, at_ms from reactions where track_id = ${trackId}
        union all
        select user_id, at_ms from comments where target_type = 'track' and target_id = ${trackId} and at_ms is not null
      ) m where abs(at_ms - ${atMs}) <= ${NEAR_MS} and user_id <> ${userId}`),
  );
  return row.n;
}

/** Every moment someone marked, by reaction or timestamped comment. */
export async function userMoments(db: DB, userId: string): Promise<{ trackId: string; atMs: number }[]> {
  return rowsOf<{ trackId: string; atMs: number }>(
    await db.execute(sql`
      select track_id as "trackId", at_ms as "atMs" from reactions where user_id = ${userId}
      union
      select target_id, at_ms from comments where user_id = ${userId} and target_type = 'track' and at_ms is not null
      limit 1000`),
  );
}
