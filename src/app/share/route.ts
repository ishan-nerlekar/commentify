import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { parseSpotifyLink } from "@/lib/spotify/links";

// Target of the Android share sheet (see manifest.ts): Spotify shares a link, we open its comments.
export function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const shared = ["url", "text", "title"].map((k) => p.get(k) ?? "").join(" ");
  const t = parseSpotifyLink(shared);
  redirect(t ? `/${t.type}/${t.id}` : `/?q=${encodeURIComponent((p.get("title") ?? p.get("text") ?? "").slice(0, 250))}`);
}
