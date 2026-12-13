import { db } from "./db";
import { clock } from "./format";
import { hottestMoments, type Pick } from "./picks";
import { getItem, getPalette } from "./spotify/cached";

/** Cover, title, your second ("2:10") and the song's hottest moment for each pick, plus the first cover's palette. */
export async function picksForCard(picks: Pick[]) {
  const ids = picks.map((p) => p.trackId);
  const [items, moments] = await Promise.all([Promise.all(ids.map((id) => getItem("track", id))), hottestMoments(db, ids)]);
  const songs = ids.map((id, i) => ({
    title: items[i]?.title ?? "Untitled",
    second: picks[i].atMs != null ? clock(picks[i].atMs!) : null,
    thumbnail: items[i]?.thumbnail ?? null,
    moment: moments[id] ? `${clock(moments[id].atMs)} ${moments[id].body}` : null,
  }));
  return { songs, palette: await getPalette(songs[0]?.thumbnail) };
}
