import { spotifyUrl, type Target } from "./links";

export type Item = { title: string; thumbnail: string | null };

/** Title and cover from Spotify's public oEmbed endpoint: no credentials, no API quota. */
export async function fetchOEmbed(t: Target, f: typeof fetch = fetch): Promise<Item | null> {
  try {
    const res = await f(`https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl(t))}`);
    if (!res.ok) return null;
    const data = await res.json();
    return typeof data.title === "string" ? { title: data.title, thumbnail: data.thumbnail_url ?? null } : null;
  } catch {
    return null;
  }
}
