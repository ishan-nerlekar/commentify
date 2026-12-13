import Link from "next/link";
import { db } from "@/lib/db";
import { clock, count } from "@/lib/format";
import { hottestMoments } from "@/lib/picks";
import { getItem } from "@/lib/spotify/cached";

/** Big cards for a few songs, each with its hottest moment or an invitation to leave the first note. With `seconds`, also your own second per song. */
export async function SongCards({ trackIds, seconds }: { trackIds: string[]; seconds?: Record<string, number | null | undefined> }) {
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
              {seconds &&
                (seconds[id] != null ? (
                  <span className="my-second">
                    Your second <span className="stamp">{clock(seconds[id]!)}</span>
                  </span>
                ) : (
                  <span className="my-second unset">Tap the second that gets you</span>
                ))}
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
