import { io } from "next/cache";
import { db } from "@/lib/db";
import { paletteVars } from "@/lib/palette";
import { profileByHandle } from "@/lib/picks";
import { getItem, getPalette } from "@/lib/spotify/cached";

/** Lights someone's page with the colours of their first song. */
export async function RoomLight({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  await io();
  const first = (await profileByHandle(db, handle))?.picks[0];
  const item = first ? await getItem("track", first.trackId) : null;
  if (!item?.thumbnail) return null;
  const palette = await getPalette(item.thumbnail);
  return (
    <>
      <style>{`.room{${paletteVars(palette)}}`}</style>
      <img className="ambient" src={item.thumbnail} alt="" aria-hidden />
    </>
  );
}
