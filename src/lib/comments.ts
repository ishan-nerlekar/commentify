import { and, desc, eq, gt, isNotNull, sql } from "drizzle-orm";
import { rowsOf, type DB } from "./db";
import { comments, user } from "./db/schema";
import type { Target, TargetType } from "./spotify/links";

export const PAGE_SIZE = 20;
export const MAX_LENGTH = 500;

export type CommentView = {
  id: string;
  body: string;
  atMs: number | null;
  likeCount: number;
  createdAt: Date;
  userId: string;
  handle: string | null;
  image: string | null;
  likedByViewer: boolean;
  targetType: TargetType;
  targetId: string;
};

function selectView(db: DB, viewerId?: string) {
  return db
    .select({
      id: comments.id,
      body: comments.body,
      atMs: comments.atMs,
      likeCount: comments.likeCount,
      createdAt: comments.createdAt,
      userId: comments.userId,
      handle: user.handle,
      image: user.image,
      targetType: comments.targetType,
      targetId: comments.targetId,
      likedByViewer: viewerId
        ? sql<boolean>`exists(select 1 from comment_likes l where l.comment_id = ${comments.id} and l.user_id = ${viewerId})`
        : sql<boolean>`false`,
    })
    .from(comments)
    .innerJoin(user, eq(user.id, comments.userId));
}

const isTarget = (t: Target) => and(eq(comments.targetType, t.type), eq(comments.targetId, t.id));

export async function listComments(db: DB, t: Target, sort: "top" | "new", offset: number, viewerId?: string): Promise<CommentView[]> {
  const order = sort === "top" ? [desc(comments.likeCount), desc(comments.createdAt), desc(comments.id)] : [desc(comments.createdAt), desc(comments.id)];
  return selectView(db, viewerId).where(isTarget(t)).orderBy(...order).limit(PAGE_SIZE).offset(Math.max(0, offset));
}

export async function countComments(db: DB, t: Target): Promise<number> {
  const [row] = await db.select({ n: sql<number>`count(*)::int` }).from(comments).where(isTarget(t));
  return row.n;
}

export async function getComment(db: DB, id: string, viewerId?: string): Promise<CommentView | null> {
  const [row] = await selectView(db, viewerId).where(eq(comments.id, id));
  return row ?? null;
}

async function recentCount(db: DB, userId: string, interval: string) {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(comments)
    .where(and(eq(comments.userId, userId), gt(comments.createdAt, sql`now() - ${interval}::interval`)));
  return row.n;
}

export async function postComment(
  db: DB,
  author: { id: string; handle: string | null },
  t: Target,
  raw: string,
  atMs?: number | null,
): Promise<{ ok: true; comment: CommentView } | { ok: false; error: string }> {
  if (!author.handle) return { ok: false, error: "Pick a handle before commenting." };
  const body = raw.trim();
  if (!body) return { ok: false, error: "Write something first." };
  if (body.length > MAX_LENGTH) return { ok: false, error: `Keep it under ${MAX_LENGTH} characters.` };
  // Guest accounts are free to make, so they get tighter limits.
  const [perMinute, perDay] = [5, 100];
  if ((await recentCount(db, author.id, "1 minute")) >= perMinute) return { ok: false, error: "You're posting fast. Wait a minute and try again." };
  if ((await recentCount(db, author.id, "1 day")) >= perDay) return { ok: false, error: `That's ${perDay} comments today. Come back tomorrow.` };
  const [row] = await db
    .insert(comments)
    .values({ targetType: t.type, targetId: t.id, userId: author.id, body, atMs: t.type === "track" ? moment(atMs) : null })
    .returning({ id: comments.id });
  return { ok: true, comment: (await getComment(db, row.id))! };
}

/** Whole seconds within the first hour, or null. */
export function moment(atMs: number | null | undefined): number | null {
  if (typeof atMs !== "number" || !Number.isFinite(atMs) || atMs < 0 || atMs > 3_600_000) return null;
  return Math.floor(atMs / 1000) * 1000;
}

export type Moment = Pick<CommentView, "id" | "body" | "handle" | "likeCount"> & { atMs: number };

/** Timestamped comments for the song's timeline, most liked first. */
export async function listMoments(db: DB, t: Target, limit = 300): Promise<Moment[]> {
  const rows = await db
    .select({ id: comments.id, body: comments.body, handle: user.handle, likeCount: comments.likeCount, atMs: comments.atMs })
    .from(comments)
    .innerJoin(user, eq(user.id, comments.userId))
    .where(and(isTarget(t), isNotNull(comments.atMs)))
    .orderBy(desc(comments.likeCount), desc(comments.createdAt))
    .limit(limit);
  return rows as Moment[];
}

/** Likes or unlikes. Each direction is one statement, so the count can't drift from the likes table. */
export async function toggleLike(db: DB, userId: string, commentId: string): Promise<{ liked: boolean; likeCount: number } | null> {
  const liked = rowsOf<{ like_count: number; changed: number }>(
    await db.execute(sql`
      with ins as (
        insert into comment_likes (comment_id, user_id)
        select ${commentId}, ${userId} where exists (select 1 from comments where id = ${commentId})
        on conflict do nothing returning 1)
      update comments set like_count = like_count + (select count(*) from ins)::int
      where id = ${commentId}
      returning like_count, (select count(*) from ins)::int as changed`),
  )[0];
  if (!liked) return null;
  if (liked.changed) return { liked: true, likeCount: liked.like_count };
  const [unliked] = rowsOf<{ like_count: number }>(
    await db.execute(sql`
      with del as (delete from comment_likes where comment_id = ${commentId} and user_id = ${userId} returning 1)
      update comments set like_count = like_count - (select count(*) from del)::int
      where id = ${commentId}
      returning like_count`),
  );
  return { liked: false, likeCount: unliked.like_count };
}

export async function deleteComment(db: DB, actor: { id: string; email: string }, commentId: string, adminEmails: string[]): Promise<boolean> {
  const [row] = await db.select({ userId: comments.userId }).from(comments).where(eq(comments.id, commentId));
  if (!row) return false;
  const isAdmin = adminEmails.includes(actor.email.toLowerCase());
  if (row.userId !== actor.id && !isAdmin) return false;
  await db.delete(comments).where(eq(comments.id, commentId));
  return true;
}

export async function mostDiscussed(db: DB, days = 7, limit = 8): Promise<(Target & { count: number })[]> {
  const rows = await db
    .select({ type: comments.targetType, id: comments.targetId, count: sql<number>`count(*)::int` })
    .from(comments)
    .where(gt(comments.createdAt, sql`now() - ${`${days} days`}::interval`))
    .groupBy(comments.targetType, comments.targetId)
    .orderBy(desc(sql`count(*)`), desc(sql`max(${comments.createdAt})`))
    .limit(limit);
  return rows;
}

export async function topToday(db: DB, limit = 6): Promise<CommentView[]> {
  return selectView(db)
    .where(gt(comments.createdAt, sql`now() - interval '1 day'`))
    .orderBy(desc(comments.likeCount), desc(comments.createdAt))
    .limit(limit);
}

const HANDLE = /^[a-z0-9_]{3,20}$/;

export async function setHandle(db: DB, userId: string, raw: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const handle = raw.trim().replace(/^@/, "").toLowerCase();
  if (!HANDLE.test(handle)) return { ok: false, error: "Use 3 to 20 letters, numbers or underscores." };
  const [taken] = await db.select({ id: user.id }).from(user).where(eq(user.handle, handle));
  if (taken && taken.id !== userId) return { ok: false, error: "That handle is taken." };
  try {
    await db.update(user).set({ handle }).where(eq(user.id, userId));
  } catch {
    return { ok: false, error: "That handle is taken." };
  }
  return { ok: true };
}

export function suggestHandle(name: string): string {
  const s = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 20);
  return s.length >= 3 ? s : "listener";
}

/** The latest notes pinned to a second, for the ticker along the bottom of every page. */
export async function recentNotes(db: DB, limit = 12): Promise<CommentView[]> {
  return selectView(db).where(isNotNull(comments.atMs)).orderBy(desc(comments.createdAt)).limit(limit);
}
