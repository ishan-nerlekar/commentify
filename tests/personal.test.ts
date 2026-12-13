import { beforeEach, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { commentLikes, comments, picks, user } from "@/lib/db/schema";
import { postComment, toggleLike } from "@/lib/comments";
import { alsoPicked, getPicks, hottestMoments, profileByHandle, savePicks, setSongOfTheDay, songOfTheDay } from "@/lib/picks";
import { alsoFelt, react, reactionHeat, userMoments } from "@/lib/reactions";
import { tasteMatch } from "@/lib/match";
import { mergeGuest } from "@/lib/accounts";
import { freshDb, makeUser } from "./helpers";

const [A, B, C, D, E] = ["0aQ1Lz7nPq4XcVb2RsTu9w", "1bR2Ma8oQr5YdWc3StUv0x", "2cS3Nb9pRs6ZeXd4TuVw1y", "3dT4Oc0qSt7AfYe5UvWx2z", "4eU5Pd1rTu8BgZf6VwXy3a"];
const pick = (trackId: string, artists = "Someone") => ({ trackId, artists });
let db: DB;
beforeEach(async () => {
  db = await freshDb();
});

describe("picks", () => {
  it("saves up to four distinct songs in order, replacing earlier picks", async () => {
    const u = await makeUser(db);
    expect(await savePicks(db, u.id, [pick(A), pick(B), pick(C), pick(D)])).toEqual({ ok: true });
    expect((await savePicks(db, u.id, [pick(A), pick(A)])).ok).toBe(false);
    expect((await savePicks(db, u.id, [pick(A), pick(B), pick(C), pick(D), pick(E)])).ok).toBe(false);
    expect((await savePicks(db, u.id, [pick("bad")])).ok).toBe(false);
    expect((await savePicks(db, u.id, [])).ok).toBe(false);
    await savePicks(db, u.id, [pick(C), pick(A)]);
    expect((await getPicks(db, u.id)).map((p) => p.trackId)).toEqual([C, A]);
    expect((await profileByHandle(db, u.handle!.toUpperCase()))?.picks.length).toBe(2);
  });

  it("suggests what people with a shared pick also chose", async () => {
    const [me, peer1, peer2, stranger] = [await makeUser(db), await makeUser(db), await makeUser(db), await makeUser(db)];
    await savePicks(db, me.id, [pick(A)]);
    await savePicks(db, peer1.id, [pick(A), pick(B)]);
    await savePicks(db, peer2.id, [pick(A), pick(B), pick(C)]);
    await savePicks(db, stranger.id, [pick(D)]);
    expect(await alsoPicked(db, me.id)).toEqual([
      { trackId: B, count: 2 },
      { trackId: C, count: 1 },
    ]);
  });

  it("finds each song's most-liked moment", async () => {
    const [u, fan] = [await makeUser(db), await makeUser(db)];
    await postComment(db, u, { type: "track", id: A }, "no time");
    const low = await postComment(db, u, { type: "track", id: A }, "intro", 4000);
    const high = await postComment(db, fan, { type: "track", id: A }, "bridge", 130000);
    if (!low.ok || !high.ok) throw new Error();
    await toggleLike(db, u.id, high.comment.id);
    expect(await hottestMoments(db, [A, B])).toEqual({ [A]: { atMs: 130000, body: "bridge", likeCount: 1 } });
  });

  it("picks a song of the day from popular songs unless an admin chose one", async () => {
    expect(await songOfTheDay(db, "2026-12-13")).toBeNull();
    const u = await makeUser(db);
    await savePicks(db, u.id, [pick(A), pick(B)]);
    const day = await songOfTheDay(db, "2026-12-13");
    expect([A, B]).toContain(day);
    expect(await songOfTheDay(db, "2026-12-13")).toBe(day); // stable within a day
    await setSongOfTheDay(db, C, "2026-12-13");
    expect(await songOfTheDay(db, "2026-12-13")).toBe(C);
  });
});

describe("reactions", () => {
  it("records valid reactions and reports who felt the same moment", async () => {
    const [u, v, w] = [await makeUser(db), await makeUser(db), await makeUser(db)];
    expect(await react(db, u.id, A, "🔥", 130_400)).toEqual({ ok: true, alsoFelt: 0 });
    expect(await react(db, v.id, A, "😭", 131_000)).toEqual({ ok: true, alsoFelt: 1 });
    await postComment(db, w, { type: "track", id: A }, "same", 128_000);
    expect(await alsoFelt(db, A, 130_000, u.id)).toBe(2);
    expect(await alsoFelt(db, A, 200_000, u.id)).toBe(0);
    for (const [emoji, at] of [["🍕", 1000], ["🔥", -5], ["🔥", Number.NaN]] as const) expect((await react(db, u.id, A, emoji, at)).ok).toBe(false);
    expect((await react(db, u.id, "nope", "🔥", 1000)).ok).toBe(false);
    expect(await reactionHeat(db, A)).toEqual([
      { s: 130, e: "🔥", n: 1 },
      { s: 131, e: "😭", n: 1 },
    ]);
    expect(await userMoments(db, w.id)).toEqual([{ trackId: A, atMs: 128000 }]);
  });

  it("allows 30 a minute", async () => {
    const u = await makeUser(db);
    for (let i = 0; i < 30; i++) await react(db, u.id, A, "✨", i * 1000);
    expect((await react(db, u.id, A, "✨", 99_000)).ok).toBe(false);
  });
});

describe("guest limits", () => {
  it("lets guests post 3 a minute", async () => {
    const guest = { ...(await makeUser(db)), isAnonymous: true };
    for (let i = 0; i < 3; i++) expect((await postComment(db, guest, { type: "track", id: A }, `c${i}`)).ok).toBe(true);
    expect((await postComment(db, guest, { type: "track", id: A }, "c4")).ok).toBe(false);
  });
});

describe("taste match", () => {
  it("scores shared songs, artists and moments, and never zero", () => {
    const none = tasteMatch({ picks: [pick(A, "X")], moments: [] }, { picks: [pick(B, "Y")], moments: [] });
    expect(none.score).toBe(18);
    const close = tasteMatch(
      { picks: [pick(A, "The Weeknd"), pick(B, "Daft Punk, The Weeknd")], moments: [{ trackId: A, atMs: 130000 }] },
      { picks: [pick(A, "The Weeknd"), pick(C, "daft punk")], moments: [{ trackId: A, atMs: 132000 }] },
    );
    expect(close.sharedTracks).toEqual([A]);
    expect(close.sharedArtists.sort()).toEqual(["daft punk", "the weeknd"]);
    expect(close.sharedMoments).toHaveLength(1);
    expect(close.score).toBe(18 + 22 + 24 + 4);
  });
});

describe("guest to Google", () => {
  it("moves comments, likes, reactions, picks and handle to the account", async () => {
    const guest = await makeUser(db, "night_owl");
    const account = await makeUser(db, null);
    const other = await makeUser(db);
    const mine = await postComment(db, guest, { type: "track", id: A }, "hello", 1000);
    const theirs = await postComment(db, other, { type: "track", id: A }, "yo");
    if (!mine.ok || !theirs.ok) throw new Error();
    await toggleLike(db, guest.id, theirs.comment.id);
    await toggleLike(db, account.id, theirs.comment.id);
    await react(db, guest.id, A, "🔥", 2000);
    await savePicks(db, guest.id, [pick(A)]);
    await mergeGuest(db, guest.id, account.id);
    await db.delete(user).where(sql`${user.id} = ${guest.id}`);
    expect((await db.select().from(comments).where(sql`${comments.userId} = ${account.id}`)).length).toBe(1);
    expect((await db.select().from(commentLikes)).length).toBe(1);
    expect((await userMoments(db, account.id)).length).toBe(2);
    expect((await db.select().from(picks)).map((p) => p.userId)).toEqual([account.id]);
    expect((await db.select({ h: user.handle }).from(user).where(sql`${user.id} = ${account.id}`))[0].h).toBe("night_owl");
  });
});
