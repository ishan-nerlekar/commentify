export type TargetType = "track" | "album";
export type Target = { type: TargetType; id: string };

export const isTargetType = (t: string): t is TargetType => t === "track" || t === "album";
export const isSpotifyId = (id: string) => /^[A-Za-z0-9]{22}$/.test(id);

const LINK = /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album)\/([A-Za-z0-9]{22})(?![A-Za-z0-9])/;
const URI = /spotify:(track|album):([A-Za-z0-9]{22})(?![A-Za-z0-9])/;

/** Finds a Spotify song or album link (or URI) anywhere in the text. */
export function parseSpotifyLink(input: string): Target | null {
  const m = input.match(LINK) ?? input.match(URI);
  return m ? { type: m[1] as TargetType, id: m[2] } : null;
}

export const spotifyUrl = (t: Target) => `https://open.spotify.com/${t.type}/${t.id}`;
