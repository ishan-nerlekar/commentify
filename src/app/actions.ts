"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { deleteComment, listComments, postComment, setHandle, toggleLike, type CommentView } from "@/lib/comments";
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
  if (!viewer) return { ok: false as const, error: "Sign in to comment." };
  if (!validTarget(t) || typeof body !== "string") return { ok: false as const, error: "Something's off with this page. Reload and try again." };
  return postComment(db, viewer, t, body, atMs);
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

export async function pickHandle(_prev: string | null, form: FormData): Promise<string | null> {
  const viewer = await getViewer();
  if (!viewer) return "Sign in first.";
  const result = await setHandle(db, viewer.id, String(form.get("handle") ?? ""));
  if (!result.ok) return result.error;
  const next = String(form.get("next") ?? "/");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}
