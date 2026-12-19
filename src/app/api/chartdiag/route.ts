// shortcut: temporary diagnosis of Apple chart fetches from the server, remove after
export async function GET() {
  const out = [];
  for (const store of ["us", "gb", "in", "br"]) {
    const t = Date.now();
    try {
      const res = await fetch(`https://rss.marketingtools.apple.com/api/v2/${store}/music/most-played/25/songs.json`, { signal: AbortSignal.timeout(15000), cache: "no-store" });
      const body = await res.text();
      out.push({ store, status: res.status, ms: Date.now() - t, bytes: body.length });
    } catch (e) {
      out.push({ store, error: String(e), ms: Date.now() - t });
    }
  }
  return Response.json(out);
}
