"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { deleteComment, listComments, postComment, setHandle, toggleLike, type CommentView } from "@/lib/comments";
import { savePicks, setSecond, setSongOfTheDay, type Pick } from "@/lib/picks";
import { wave } from "@/lib/twins";
import { alsoFelt, react } from "@/lib/reactions";
import { adminEmails, getViewer } from "@/lib/session";
import { isSpotifyId, isTargetType, type Target } from "@/lib/spotify/links";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validTarget = (t: Target) => isTargetType(t?.type) && isSpotifyId(t?.id);

export async function loadComments(t: Target, sort: "top" | "new", offset: number): Promise<CommentView[]> {
  if (!validTarget(t) || !Number.isInteger(offset)) return [];
  const viewer = await getViewer();
  return listComments(db, t, sort === "new" ? "new" : "top", offset, viewer?.id);
}

export async function postAction(t: Target, body: string, atMs: number | null = null) {
  const viewer = await getViewer();
  if (!viewer) return { ok: false as const, error: "Pick a handle to comment." };
  if (!validTarget(t) || typeof body !== "string") return { ok: false as const, error: "Something's off with this page. Reload and try again." };
  const r = await postComment(db, viewer, t, body, atMs);
  if (!r.ok) return r;
  const felt = r.comment.atMs != null ? await alsoFelt(db, t.id, r.comment.atMs, viewer.id) : 0;
  return { ...r, alsoFelt: felt };
}

export async function likeAction(commentId: string) {
  const viewer = await getViewer();
  if (!viewer || !UUID.test(commentId)) return null;
  return toggleLike(db, viewer.id, commentId);
}

export async function deleteAction(commentId: string) {
  const viewer = await getViewer();
  if (!viewer || !UUID.test(commentId)) return false;
  return deleteComment(db, viewer, commentId, adminEmails());
}

/** The /welcome page form (Google sign-ins without a handle). */
export async function pickHandle(_prev: string | null, form: FormData): Promise<string | null> {
  const viewer = await getViewer();
  if (!viewer) return "Sign in first.";
  const result = await setHandle(db, viewer.id, String(form.get("handle") ?? ""));
  if (!result.ok) return result.error;
  const next = String(form.get("next") ?? "/");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function savePicksAction(input: Pick[]) {
  const viewer = await getViewer();
  if (!viewer) return { ok: false as const, error: "Reload the page and try again." };
  const r = await savePicks(db, viewer.id, Array.isArray(input) ? input : []);
  if (r.ok) refresh();
  return r;
}

export async function reactAction(trackId: string, emoji: string, atMs: number) {
  const viewer = await getViewer();
  if (!viewer) return { ok: false as const, error: "Reload the page and try again." };
  return react(db, viewer.id, trackId, emoji, atMs);
}

export async function makeSongOfDay(trackId: string) {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return false;
  return setSongOfTheDay(db, trackId);
}

/** "The second that gets me" for one of your picks. */
export async function setSecondAction(trackId: string, atMs: number) {
  const viewer = await getViewer();
  if (!viewer) return { ok: false as const, error: "Sign in to save your second." };
  const r = await setSecond(db, viewer.id, String(trackId ?? ""), Number(atMs));
  if (r.ok) refresh();
  return r;
}

export async function waveAction(handle: string) {
  const viewer = await getViewer();
  if (!viewer?.handle) return { ok: false as const, error: "Pick a handle first." };
  const r = await wave(db, viewer.id, String(handle ?? ""));
  if (r.ok) refresh();
  return r;
}
