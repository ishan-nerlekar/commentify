import { db } from "@/lib/db";
import { cardSize, renderPicksCard } from "@/lib/card";
import { profileByHandle } from "@/lib/picks";
import { picksForCard } from "@/lib/profile-card";

export const size = cardSize;
export const contentType = "image/png";
export const alt = "Four songs on Cuenote";

export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const profile = await profileByHandle(db, handle);
  const { songs, palette } = await picksForCard(profile?.picks ?? []);
  return renderPicksCard(profile ? `@${profile.handle}'s 4 songs` : "Pick 4 songs on Cuenote", songs, palette);
}
