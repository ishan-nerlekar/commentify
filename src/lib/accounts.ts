import { eq, sql } from "drizzle-orm";
import type { DB } from "./db";
import { comments, picks, reactions, user } from "./db/schema";

/**
 * When a guest signs in with Google, moves everything they made to the Google account
 * before the guest account is deleted (which would cascade-delete it all).
 */
export async function mergeGuest(db: DB, guestId: string, accountId: string) {
  await db.update(comments).set({ userId: accountId }).where(eq(comments.userId, guestId));
  await db.update(reactions).set({ userId: accountId }).where(eq(reactions.userId, guestId));
  // Likes: keep the account's own where both liked the same comment.
  await db.execute(sql`insert into comment_likes (comment_id, user_id, created_at)
    select comment_id, ${accountId}, created_at from comment_likes where user_id = ${guestId} on conflict do nothing`);
  // Picks and handle carry over only if the account has none yet.
  const [existing] = await db.select({ n: sql<number>`count(*)::int` }).from(picks).where(eq(picks.userId, accountId));
  if (!existing.n) await db.update(picks).set({ userId: accountId }).where(eq(picks.userId, guestId));
  const [guest] = await db.select({ handle: user.handle }).from(user).where(eq(user.id, guestId));
  const [account] = await db.select({ handle: user.handle }).from(user).where(eq(user.id, accountId));
  if (guest?.handle && !account?.handle) {
    await db.update(user).set({ handle: null }).where(eq(user.id, guestId));
    await db.update(user).set({ handle: guest.handle }).where(eq(user.id, accountId));
  }
}
