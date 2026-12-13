import type { NextRequest } from "next/server";
import { search } from "@/lib/spotify/cached";

/** Type-ahead suggestions. A GET so the browser runs them in parallel and can cancel stale ones (server actions run one at a time). */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 250);
  const albums = req.nextUrl.searchParams.get("albums") === "1";
  if (q.length < 2) return Response.json({ tracks: [], albums: [] });
  const r = await search(q);
  if (!r.ok) return Response.json({ tracks: [], albums: [] });
  return Response.json(
    { tracks: r.tracks, albums: albums ? r.albums.slice(0, 3) : [] },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
