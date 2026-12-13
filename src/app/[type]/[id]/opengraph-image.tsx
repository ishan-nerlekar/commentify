import { db } from "@/lib/db";
import { listComments } from "@/lib/comments";
import { cardSize, renderCard } from "@/lib/card";
import { getItem, getPalette } from "@/lib/spotify/cached";
import { isSpotifyId, isTargetType } from "@/lib/spotify/links";

export const size = cardSize;
export const contentType = "image/png";
export const alt = "The most-liked comment on this song";

export default async function Image({ params }: { params: Promise<{ type: string; id: string }> }) {
  const { type, id } = await params;
  if (!isTargetType(type) || !isSpotifyId(id)) return renderCard(null, null);
  const [item, [top]] = await Promise.all([getItem(type, id), listComments(db, { type, id }, "top", 0)]);
  return renderCard(item, top?.likeCount ? top : null, await getPalette(item?.thumbnail));
}
