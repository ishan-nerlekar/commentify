import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Comments } from "@/components/Comments";
import { LcdClock, LcdStatus, MarkButton, MySecond, NowPlaying, PlayerProvider, PlayerSlot, Reactions, SongScroll, Timeline } from "@/components/Listening";
import { SongOfDayButton } from "@/components/SongOfDayButton";
import { Masthead } from "@/components/Masthead";
import { db } from "@/lib/db";
import { countComments, getComment, listComments, listMoments } from "@/lib/comments";
import { getPicks } from "@/lib/picks";
import { reactionHeat } from "@/lib/reactions";
import { getViewer } from "@/lib/session";
import { getItem } from "@/lib/spotify/cached";
import { isSpotifyId, isTargetType, spotifyUrl, type Target } from "@/lib/spotify/links";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function readTarget(params: Promise<{ type: string; id: string }>): Promise<Target> {
  const { type, id } = await params;
  if (!isTargetType(type) || !isSpotifyId(id)) notFound();
  return { type, id };
}

export async function generateMetadata({ params }: PageProps<"/[type]/[id]">): Promise<Metadata> {
  const t = await readTarget(params);
  const item = await getItem(t.type, t.id);
  return { title: item?.title ?? "Comments", description: `What people are saying about ${item?.title ?? "this"} on Spotify.` };
}

export default function Page(props: PageProps<"/[type]/[id]">) {
  return (
    <Suspense fallback={<div className="room room-loading" />}>
      <ItemPage {...props} />
    </Suspense>
  );
}

async function ItemPage({ params, searchParams }: PageProps<"/[type]/[id]">) {
  const t = await readTarget(params);
  await io(); // comments are live: keep them out of the prerendered shell
  const [item, viewer, total] = await Promise.all([getItem(t.type, t.id), getViewer(), countComments(db, t)]);
  if (!item && total === 0) notFound();

  const [initial, moments, heat, myPicks] = await Promise.all([
    listComments(db, t, "top", 0, viewer?.id),
    t.type === "track" ? listMoments(db, t) : [],
    t.type === "track" ? reactionHeat(db, t.id) : [],
    viewer && t.type === "track" ? getPicks(db, viewer.id) : [],
  ]);
  const myPick = myPicks.find((p) => p.trackId === t.id);
  const c = (await searchParams).c;
  const shared = typeof c === "string" && UUID.test(c) ? await getComment(db, c, viewer?.id) : null;
  const pinned = shared && shared.targetId === t.id ? shared : null;
  const top = initial[0]?.likeCount ? initial[0] : null;
  const title = item?.title ?? "Song details unavailable right now";

  return (
    <div className="room">
      <Masthead />
      <PlayerProvider target={t} moments={moments} heat={heat}>
        <section className="hero song-hero" aria-labelledby="song-title">
          <div className="song-head">
            <h1 id="song-title" className="hero-title">
              {title}
            </h1>
            <p className="song-links">
              <a className="link" href={spotifyUrl(t)}>
                Open in Spotify
              </a>
              {viewer?.isAdmin && t.type === "track" && <SongOfDayButton trackId={t.id} />}
            </p>
          </div>
          <div className="deck song-deck">
            <div className="deck-left">
              {item?.thumbnail ? <img className="deck-cover" src={item.thumbnail} alt="" width={640} height={640} /> : <span className="deck-cover cover-blank" />}
              <PlayerSlot target={t} title={title} />
            </div>
            <div className="deck-right">
              <div className="lcd">
                <LcdStatus title={item?.title ?? (t.type === "album" ? "Album" : "Song")} />
                <LcdClock />
                <NowPlaying top={pinned ?? top} />
              </div>
              <Timeline />
              {t.type === "track" && (
                <div className="deck-controls">
                  <Reactions signedIn={!!viewer} />
                  <MarkButton />
                </div>
              )}
            </div>
          </div>
          {myPick && <MySecond initial={myPick.atMs ?? null} />}
        </section>
        {t.type === "track" && (moments.length > 0 || heat.length > 0) && <SongScroll cover={item?.thumbnail ?? null} />}
        <main className="thread song-thread">
          <Comments key={t.id} target={t} initial={initial} total={total} viewer={viewer} pinned={pinned} />
        </main>
      </PlayerProvider>
    </div>
  );
}
