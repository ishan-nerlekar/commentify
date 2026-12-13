import { db } from "@/lib/db";
import { getComment } from "@/lib/comments";
import { cardSize, renderCard } from "@/lib/card";
import { getItem, getPalette } from "@/lib/spotify/cached";

export const size = cardSize;
export const contentType = "image/png";
export const alt = "A comment on Commentify";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = UUID.test(id) ? await getComment(db, id) : null;
  const item = c ? await getItem(c.targetType, c.targetId) : null;
  return renderCard(item, c, await getPalette(item?.thumbnail));
}
