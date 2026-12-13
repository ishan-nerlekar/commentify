import { describe, expect, it, vi } from "vitest";
import { parseSpotifyLink } from "@/lib/spotify/links";
import { fetchOEmbed } from "@/lib/spotify/oembed";
import { searchSpotify } from "@/lib/spotify/search";

const ID = "4uLU6hMCjMI75M1A2tKUQC";

describe("parseSpotifyLink", () => {
  it("reads share links, intl prefixes, URIs and links inside text", () => {
    expect(parseSpotifyLink(`https://open.spotify.com/track/${ID}?si=abc123`)).toEqual({ type: "track", id: ID });
    expect(parseSpotifyLink(`https://open.spotify.com/intl-de/album/${ID}`)).toEqual({ type: "album", id: ID });
    expect(parseSpotifyLink(`spotify:track:${ID}`)).toEqual({ type: "track", id: ID });
    expect(parseSpotifyLink(`listen https://open.spotify.com/track/${ID} !!`)).toEqual({ type: "track", id: ID });
  });
  it("rejects anything else", () => {
    expect(parseSpotifyLink("hello")).toBeNull();
    expect(parseSpotifyLink("https://open.spotify.com/track/short")).toBeNull();
    expect(parseSpotifyLink(`https://open.spotify.com/playlist/${ID}`)).toBeNull();
  });
});

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

describe("fetchOEmbed", () => {
  it("returns title and thumbnail", async () => {
    const f = vi.fn().mockResolvedValue(json({ title: "Never Gonna", thumbnail_url: "https://i.scdn.co/x" }));
    expect(await fetchOEmbed({ type: "track", id: ID }, f)).toEqual({ title: "Never Gonna", thumbnail: "https://i.scdn.co/x" });
    expect(f.mock.calls[0][0]).toContain(encodeURIComponent(`https://open.spotify.com/track/${ID}`));
  });
  it("returns null on 404 or network failure", async () => {
    expect(await fetchOEmbed({ type: "track", id: ID }, vi.fn().mockResolvedValue(json({}, 404)))).toBeNull();
    expect(await fetchOEmbed({ type: "track", id: ID }, vi.fn().mockRejectedValue(new Error("down")))).toBeNull();
  });
});

describe("searchSpotify", () => {
  process.env.SPOTIFY_CLIENT_ID = "id";
  process.env.SPOTIFY_CLIENT_SECRET = "secret";
  const token = () => json({ access_token: "t", expires_in: 3600 });
  const results = () => json({
    tracks: { items: [{ id: ID, name: "Song", artists: [{ name: "A" }, { name: "B" }], album: { images: [{ url: "img" }] } }] },
    albums: { items: [{ id: ID, name: "Record", artists: [{ name: "A" }], images: [] }] },
  });
  const searchCalls = (f: ReturnType<typeof vi.fn>) => f.mock.calls.filter((c) => String(c[0]).includes("/v1/search")).length;

  it("maps tracks and albums", async () => {
    const f = vi.fn().mockResolvedValueOnce(token()).mockResolvedValueOnce(results());
    expect(await searchSpotify("song", f)).toEqual({
      ok: true,
      tracks: [{ id: ID, name: "Song", artists: "A, B", image: "img" }],
      albums: [{ id: ID, name: "Record", artists: "A", image: null }],
    });
    expect(String(f.mock.calls[1][0])).toContain("limit=10");
  });
  it("stops at once when the quota is exceeded", async () => {
    const f = vi.fn().mockResolvedValue(json({ error: { status: 429, reason: "QUOTA_EXCEEDED" } }, 429));
    expect(await searchSpotify("song", f)).toEqual({ ok: false, reason: "quota" });
    expect(searchCalls(f)).toBe(1);
  });
  it("retries a rate limit after Retry-After, at most 3 times", async () => {
    const limited = () => json({ error: { status: 429 } }, 429, { "retry-after": "0" });
    const ok = vi.fn().mockResolvedValueOnce(limited()).mockResolvedValueOnce(results());
    expect((await searchSpotify("song", ok)).ok).toBe(true);
    const never = vi.fn().mockImplementation(async () => limited());
    expect(await searchSpotify("song", never)).toEqual({ ok: false, reason: "unavailable" });
    expect(searchCalls(never)).toBe(4);
  });
});
