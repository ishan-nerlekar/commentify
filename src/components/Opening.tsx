import { io } from "next/cache";
import { db } from "@/lib/db";
import { clock } from "@/lib/format";
import { hottestMoments, songOfTheDay } from "@/lib/picks";
import { topToday } from "@/lib/comments";
import { getItem } from "@/lib/spotify/cached";
import { HeroClock } from "./HeroClock";
import { SignInButton } from "./SignIn";

/** Signed-out home: one real moment, set huge. Today's song at its most-loved second, or the best-liked timestamped note. */
export async function Opening() {
  await io();
  const sotd = await songOfTheDay(db);
  let moment = sotd ? (await hottestMoments(db, [sotd]))[sotd] : undefined;
  let trackId = sotd;
  let handle: string | null = null;
  if (!moment) {
    const top = (await topToday(db, 20)).find((c) => c.atMs != null && c.targetType === "track");
    if (top) [moment, trackId, handle] = [{ atMs: top.atMs!, body: top.body, likeCount: top.likeCount }, top.targetId, top.handle];
  }
  const item = trackId ? await getItem("track", trackId) : null;

  return (
    <section className="opening" aria-labelledby="opening-title">
      <div className="opening-stage">
        {item?.thumbnail && <img className="opening-cover" src={item.thumbnail} alt="" />}
        <HeroClock to={moment?.atMs ?? 0} />
        {moment && (
          <blockquote className="opening-quote">
            <p>“{moment.body}”</p>
            <cite>
              {handle ? `@${handle}, ` : ""}
              {clock(moment.atMs)} into {item?.title ?? "a song"}
            </cite>
          </blockquote>
        )}
      </div>
      <div className="opening-foot">
        <h1 id="opening-title" className="opening-title">
          Every song has a second that gets you.
        </h1>
        <div className="opening-cta">
          <p>Pick 4 songs, mark your seconds, and meet the stranger who felt the same ones.</p>
          <SignInButton label="Find your second" />
        </div>
      </div>
    </section>
  );
}
