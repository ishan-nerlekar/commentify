import { beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { commentLikes, comments } from "@/lib/db/schema";
import {
  countComments,
  deleteComment,
  getComment,
  listComments,
  listMoments,
  mostDiscussed,
  postComment,
  setHandle,
  suggestHandle,
  toggleLike,
  topToday,
} from "@/lib/comments";
import { freshDb, makeUser } from "./helpers";

const song = { type: "track" as const, id: "4uLU6hMCjMI75M1A2tKUQC" };
let db: DB;
beforeEach(async () => {
  db = await freshDb();
});

async function post(user: { id: string; handle: string | null }, body = "great song") {
  const r = await postComment(db, user, song, body);
  if (!r.ok) throw new Error(r.error);
  return r.comment;
}

describe("posting", () => {
  it("trims and accepts up to 500 characters", async () => {
    const u = await makeUser(db);
    expect((await post(u, "  hello \n world  ")).body).toBe("hello \n world");
    expect((await postComment(db, u, song, "x".repeat(500))).ok).toBe(true);
  });
  it("refuses empty, blank, too long, and handle-less posts", async () => {
    const u = await makeUser(db);
    for (const body of ["", "   \n ", "x".repeat(501)]) expect((await postComment(db, u, song, body)).ok).toBe(false);
    const noHandle = await makeUser(db, null);
    expect(await postComment(db, noHandle, song, "hi")).toEqual({ ok: false, error: "Pick a handle before commenting." });
  });
  it("allows 5 comments a minute, then refuses", async () => {
    const u = await makeUser(db);
    for (let i = 0; i < 5; i++) await post(u, `c${i}`);
    const sixth = await postComment(db, u, song, "c6");
    expect(sixth.ok).toBe(false);
  });
  it("allows 100 a day", async () => {
    const u = await makeUser(db);
    await db.insert(comments).values(
      Array.from({ length: 100 }, (_, i) => ({ targetType: "track" as const, targetId: song.id, userId: u.id, body: `${i}`, createdAt: new Date(Date.now() - 3_600_000) })),
    );
    expect((await postComment(db, u, song, "one more")).ok).toBe(false);
  });
});

describe("moments", () => {
  it("keeps a valid timestamp on songs and drops it elsewhere", async () => {
    const u = await makeUser(db);
    const at = await postComment(db, u, song, "the drop", 130_400);
    expect(at.ok && at.comment.atMs).toBe(130_000);
    const album = await postComment(db, u, { type: "album", id: song.id }, "whole record", 5_000);
    expect(album.ok && album.comment.atMs).toBeNull();
    for (const bad of [-1, 3_600_001, Number.NaN, 1.5e10]) {
      const r = await postComment(db, await makeUser(db), song, `bad ${bad}`, bad);
      expect(r.ok && r.comment.atMs).toBeNull();
    }
  });
  it("lists timestamped comments, most liked first", async () => {
    const [a, b] = [await makeUser(db), await makeUser(db)];
    await postComment(db, a, song, "no moment");
    const first = await postComment(db, a, song, "intro", 4_000);
    const second = await postComment(db, b, song, "bridge", 130_000);
    if (!first.ok || !second.ok) throw new Error();
    await toggleLike(db, a.id, second.comment.id);
    expect((await listMoments(db, song)).map((m) => [m.body, m.atMs])).toEqual([["bridge", 130_000], ["intro", 4_000]]);
  });
});

describe("ordering", () => {
  it("Top sorts by likes, ties newest first; Newest by time", async () => {
    const [a, b, c] = [await makeUser(db), await makeUser(db), await makeUser(db)];
    const old = await post(a, "old");
    await db.execute(sql`update comments set created_at = now() - interval '1 hour' where id = ${old.id}`);
    const liked = await post(b, "liked");
    const fresh = await post(c, "fresh");
    await toggleLike(db, a.id, liked.id);
    expect((await listComments(db, song, "top", 0)).map((x) => x.body)).toEqual(["liked", "fresh", "old"]);
    expect((await listComments(db, song, "new", 0)).map((x) => x.body)).toEqual(["fresh", "liked", "old"]);
    expect(await countComments(db, song)).toBe(3);
    expect((await listComments(db, song, "top", 0, a.id)).find((x) => x.id === liked.id)?.likedByViewer).toBe(true);
    expect((await getComment(db, fresh.id))?.targetId).toBe(song.id);
  });
  it("pages 20 at a time", async () => {
    const u = await makeUser(db);
    await db.insert(comments).values(Array.from({ length: 25 }, (_, i) => ({ targetType: "track" as const, targetId: song.id, userId: u.id, body: `${i}` })));
    expect((await listComments(db, song, "new", 0)).length).toBe(20);
    expect((await listComments(db, song, "new", 20)).length).toBe(5);
  });
});

describe("likes", () => {
  it("toggles and keeps the count in step with the likes table", async () => {
    const [a, b, c] = [await makeUser(db), await makeUser(db), await makeUser(db)];
    const cm = await post(a);
    expect(await toggleLike(db, b.id, cm.id)).toEqual({ liked: true, likeCount: 1 });
    expect(await toggleLike(db, b.id, cm.id)).toEqual({ liked: false, likeCount: 0 });
    await Promise.all([toggleLike(db, b.id, cm.id), toggleLike(db, c.id, cm.id)]);
    const [{ likeCount }] = await db.select({ likeCount: comments.likeCount }).from(comments);
    const rows = await db.select().from(commentLikes);
    expect(likeCount).toBe(2);
    expect(rows.length).toBe(2);
  });
});

describe("deleting", () => {
  it("lets the author or an admin delete, nobody else", async () => {
    const [author, stranger] = [await makeUser(db), await makeUser(db)];
    const admin = await makeUser(db, "boss", "boss@example.com");
    const one = await post(author);
    await toggleLike(db, stranger.id, one.id);
    expect(await deleteComment(db, stranger, one.id, ["boss@example.com"])).toBe(false);
    expect(await deleteComment(db, author, one.id, [])).toBe(true);
    expect((await db.select().from(commentLikes)).length).toBe(0);
    const two = await post(author);
    expect(await deleteComment(db, admin, two.id, ["boss@example.com"])).toBe(true);
  });
});

describe("handles", () => {
  it("validates, normalizes and keeps them unique", async () => {
    const [a, b] = [await makeUser(db, null), await makeUser(db, null)];
    expect((await setHandle(db, a.id, "ab")).ok).toBe(false);
    expect((await setHandle(db, a.id, "no spaces")).ok).toBe(false);
    expect(await setHandle(db, a.id, "@Night_Owl")).toEqual({ ok: true });
    expect(await setHandle(db, b.id, "night_owl")).toEqual({ ok: false, error: "That handle is taken." });
    expect(suggestHandle("Ishan K. Mehta")).toBe("ishan_k_mehta");
    expect(suggestHandle("李")).toBe("listener");
  });
});

describe("home page lists", () => {
  it("finds the most discussed items this week and today's top comments", async () => {
    const [a, b] = [await makeUser(db), await makeUser(db)];
    const other = { type: "album" as const, id: "1ATL5GLyefJaxhQzSPVrLX" };
    await post(a, "one");
    const best = await post(b, "two");
    await postComment(db, a, other, "elsewhere");
    await toggleLike(db, a.id, best.id);
    expect(await mostDiscussed(db)).toEqual([
      { type: "track", id: song.id, count: 2 },
      { type: "album", id: other.id, count: 1 },
    ]);
    expect((await topToday(db))[0].body).toBe("two");
  });
});
