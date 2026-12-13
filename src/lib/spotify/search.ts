export type Hit = { id: string; name: string; artists: string; image: string | null };
export type SearchResult = { ok: true; tracks: Hit[]; albums: Hit[] } | { ok: false; reason: "quota" | "unavailable" };

type Raw = { id: string; name: string; artists: { name: string }[]; images?: { url: string }[]; album?: { images: { url: string }[] } };

let token: { value: string; expires: number } | null = null;

async function getToken(f: typeof fetch): Promise<string | null> {
  if (token && token.expires > Date.now()) return token.value;
  const basic = Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString("base64");
  const res = await f("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) return null;
  const data = await res.json();
  token = { value: data.access_token, expires: Date.now() + (data.expires_in - 60) * 1000 };
  return token.value;
}

const toHit = (r: Raw): Hit => ({
  id: r.id,
  name: r.name,
  artists: r.artists.map((a) => a.name).join(", "),
  image: (r.album?.images ?? r.images ?? [])[0]?.url ?? null,
});

/** Songs and albums matching `q`, via the Web API with the app's own credentials. */
export async function searchSpotify(q: string, f: typeof fetch = fetch): Promise<SearchResult> {
  try {
    const url = `https://api.spotify.com/v1/search?type=track,album&limit=10&q=${encodeURIComponent(q.slice(0, 250))}`;
    for (let attempt = 0; attempt <= 3; attempt++) {
      const access = await getToken(f);
      if (!access) return { ok: false, reason: "unavailable" };
      const res = await f(url, { headers: { Authorization: `Bearer ${access}` } });
      if (res.status === 401) token = null;
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}));
        if (body?.error?.reason === "QUOTA_EXCEEDED") return { ok: false, reason: "quota" };
        const wait = Number(res.headers.get("retry-after") ?? 1);
        if (attempt < 3) await new Promise((r) => setTimeout(r, Math.min(wait, 10) * 1000));
        continue;
      }
      if (!res.ok) continue;
      const data = await res.json();
      return { ok: true, tracks: (data.tracks?.items ?? []).map(toHit), albums: (data.albums?.items ?? []).map(toHit) };
    }
  } catch {
    // network failure: fall through
  }
  return { ok: false, reason: "unavailable" };
}
