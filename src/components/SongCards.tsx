import Link from "next/link";
import { db } from "@/lib/db";
import { clock, count } from "@/lib/format";
import { hottestMoments } from "@/lib/picks";
import { getItem } from "@/lib/spotify/cached";

/** Big cards for a few songs, each with its hottest moment or an invitation to leave the first note. */
export async function SongCards({ trackIds }: { trackIds: string[] }) {
  const [items, moments] = await Promise.all([Promise.all(trackIds.map((id) => getItem("track", id))), hottestMoments(db, trackIds)]);
  return (
    <ul className="song-cards">
      {trackIds.map((id, i) => {
        const m = moments[id];
        return (
          <li key={id}>
            <Link href={`/track/${id}`} className="song-card">
              {items[i]?.thumbnail ? <img src={items[i]!.thumbnail!} alt="" /> : <span className="cover-blank" />}
              <strong>{items[i]?.title ?? "Untitled"}</strong>
              {m ? (
                <span className="song-card-moment">
                  <span className="stamp">{clock(m.atMs)}</span> {m.body}
                  <span className="muted">{count(m.likeCount, "like")}</span>
                </span>
              ) : (
                <span className="song-card-moment muted">No one&apos;s here yet. Leave the first note.</span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
