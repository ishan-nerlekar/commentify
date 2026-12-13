import type { Metadata } from "next";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Comments } from "@/components/Comments";
import { MySecond, NowPlaying, PlayerProvider, PlayerSlot, Reactions, SongScroll, Timeline } from "@/components/Listening";
import { SongOfDayButton } from "@/components/SongOfDayButton";
import { Masthead } from "@/components/Masthead";
import { db } from "@/lib/db";
import { countComments, getComment, listComments, listMoments } from "@/lib/comments";
import { paletteStyle } from "@/lib/palette";
import { getPicks } from "@/lib/picks";
import { reactionHeat } from "@/lib/reactions";
import { getViewer } from "@/lib/session";
import { getItem, getPalette } from "@/lib/spotify/cached";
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

  const [initial, moments, heat, palette, myPicks] = await Promise.all([
    listComments(db, t, "top", 0, viewer?.id),
    t.type === "track" ? listMoments(db, t) : [],
    t.type === "track" ? reactionHeat(db, t.id) : [],
    getPalette(item?.thumbnail),
    viewer && t.type === "track" ? getPicks(db, viewer.id) : [],
  ]);
  const myPick = myPicks.find((p) => p.trackId === t.id);
  const c = (await searchParams).c;
  const shared = typeof c === "string" && UUID.test(c) ? await getComment(db, c, viewer?.id) : null;
  const pinned = shared && shared.targetId === t.id ? shared : null;
  const top = initial[0]?.likeCount ? initial[0] : null;
  const title = item?.title ?? "Song details unavailable right now";

  return (
    <div className="room" style={paletteStyle(palette)}>
      {item?.thumbnail && <img className="ambient" src={item.thumbnail} alt="" aria-hidden />}
      <Masthead />
      <PlayerProvider target={t} moments={moments} heat={heat}>
        <div className="song-layout">
          <header className="song-side">
            {item?.thumbnail && <img className="cover" src={item.thumbnail} alt="" width={640} height={640} />}
            <PlayerSlot target={t} title={title} />
          </header>
          <div className="stage">
            <div className="song-title-block">
              <h1 className="item-title">{title}</h1>
              <p className="song-links">
                <a className="link" href={spotifyUrl(t)}>
                  Open in Spotify
                </a>
                {viewer?.isAdmin && t.type === "track" && <SongOfDayButton trackId={t.id} />}
              </p>
            </div>
            <Timeline />
            {myPick && <MySecond initial={myPick.atMs ?? null} />}
            {t.type === "track" && <Reactions signedIn={!!viewer} />}
            <NowPlaying top={pinned ?? top} />
          </div>
        </div>
        {t.type === "track" && (moments.length > 0 || heat.length > 0) && <SongScroll cover={item?.thumbnail ?? null} />}
        <main className="thread song-thread">
          <Comments key={t.id} target={t} initial={initial} total={total} viewer={viewer} pinned={pinned} />
        </main>
      </PlayerProvider>
    </div>
  );
}
