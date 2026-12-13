import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Masthead } from "@/components/Masthead";
import { RoomLight } from "@/components/RoomLight";
import { ShareMine } from "@/components/Mine";
import { SongCards } from "@/components/SongCards";
import { SongPicker } from "@/components/SongPicker";
import { SignInButton } from "@/components/SignIn";
import { db } from "@/lib/db";
import { clock } from "@/lib/format";
import { tasteMatch } from "@/lib/match";
import { getPicks, profileByHandle } from "@/lib/picks";
import { userMoments } from "@/lib/reactions";
import { getViewer } from "@/lib/session";
import { getItem } from "@/lib/spotify/cached";

export async function generateMetadata({ params }: PageProps<"/match/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  return { title: { absolute: `How alike are your ears and @${handle.toLowerCase()}'s?` }, description: "Pick 4 songs and find out." };
}

export default function Page(props: PageProps<"/match/[handle]">) {
  return (
    <div className="room">
      <Suspense fallback={null}>
        <RoomLight params={props.params} />
      </Suspense>
      <Suspense fallback={<header className="masthead" />}>
        <Masthead />
      </Suspense>
      <Suspense fallback={<div className="hero" />}>
        <MatchView {...props} />
      </Suspense>
    </div>
  );
}

async function MatchView({ params }: PageProps<"/match/[handle]">) {
  const { handle } = await params;
  await io();
  const [them, viewer] = await Promise.all([profileByHandle(db, handle), getViewer()]);
  if (!them) notFound();
  const mine = viewer ? await getPicks(db, viewer.id) : [];

  if (viewer?.id === them.id)
    return (
      <div className="hero hero-mine">
        <h1 className="section-title mine-title">This is your match link</h1>
        <p className="lede">Send it to a friend. They pick their 4, and you both see how alike your ears are.</p>
        <ShareMine handle={viewer.handle} />
      </div>
    );

  if (!mine.length)
    return (
      <div className="hero">
        <h1 className="home-title">How alike are your ears and @{them.handle}&apos;s?</h1>
        <p className="lede">Pick 4 songs you&apos;d play on repeat to find out.</p>
        {viewer ? <SongPicker /> : <SignInButton label="Continue with Google" />}
      </div>
    );

  const [myMoments, theirMoments] = await Promise.all([userMoments(db, viewer!.id), userMoments(db, them.id)]);
  const m = tasteMatch({ picks: mine, moments: myMoments }, { picks: them.picks, moments: theirMoments });
  const sharedTitles = await Promise.all(m.sharedTracks.map((id) => getItem("track", id)));
  const momentTitles = await Promise.all(m.sharedMoments.slice(0, 3).map((x) => getItem("track", x.trackId)));
  const verdict = m.score >= 70 ? "Basically the same ears." : m.score >= 40 ? "Plenty in common." : "Opposites. Time to swap songs.";

  return (
    <div className="hero hero-mine">
      <p className="match-score">{m.score}%</p>
      <h1 className="section-title mine-title">
        You and @{them.handle}: {verdict}
      </h1>
      <ul className="match-reasons">
        {m.sharedTracks.map((id, i) => (
          <li key={id}>You both picked {sharedTitles[i]?.title ?? "the same song"}</li>
        ))}
        {m.sharedArtists.map((a) => (
          <li key={a}>You both love {a.replace(/\b\w/g, (c) => c.toUpperCase())}</li>
        ))}
        {m.sharedMoments.slice(0, 3).map((x, i) => (
          <li key={`${x.trackId}-${x.atMs}`}>
            You both felt something at {clock(x.atMs)} in {momentTitles[i]?.title ?? "the same song"}
          </li>
        ))}
        {!m.sharedTracks.length && !m.sharedArtists.length && !m.sharedMoments.length && <li>No overlap yet. Play their songs and react.</li>}
      </ul>
      <h2 className="section-title">@{them.handle}&apos;s 4</h2>
      <SongCards trackIds={them.picks.map((p) => p.trackId)} />
      <div className="mine-actions">
        <ShareMine handle={viewer!.handle} />
        <Link href="/" className="link">
          Your songs
        </Link>
      </div>
    </div>
  );
}
