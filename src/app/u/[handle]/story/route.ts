import type { NextRequest } from "next/server";
import { renderStoryCard } from "@/lib/card";
import { db } from "@/lib/db";
import { profileByHandle } from "@/lib/picks";
import { picksForCard } from "@/lib/profile-card";

/** The 9:16 story image for someone's 4 songs. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/u/[handle]/story">) {
  const { handle } = await ctx.params;
  const profile = await profileByHandle(db, handle);
  if (!profile?.handle || !profile.picks.length) return new Response("Not found", { status: 404 });
  const { songs, palette } = await picksForCard(profile.picks);
  const res = await renderStoryCard(profile.handle, songs, palette);
  res.headers.set("Cache-Control", "public, max-age=60");
  return res;
}
