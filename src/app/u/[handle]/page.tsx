import type { Metadata } from "next";
import Link from "next/link";
import { io } from "next/cache";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Masthead } from "@/components/Masthead";
import { RoomLight } from "@/components/RoomLight";
import { SongCards } from "@/components/SongCards";
import { db } from "@/lib/db";
import { profileByHandle } from "@/lib/picks";
import { getViewer } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  return { title: { absolute: `@${handle.toLowerCase()}'s 4 songs on Cuenote` }, description: "Four songs on repeat, and what everyone felt at every second of them." };
}

export default function Page(props: PageProps<"/u/[handle]">) {
  return (
    <div className="room">
      <Suspense fallback={null}>
        <RoomLight params={props.params} />
      </Suspense>
      <Suspense fallback={<header className="masthead" />}>
        <Masthead />
      </Suspense>
      <Suspense fallback={<div className="hero" />}>
        <Profile {...props} />
      </Suspense>
    </div>
  );
}

async function Profile({ params }: PageProps<"/u/[handle]">) {
  const { handle } = await params;
  await io();
  const [profile, viewer] = await Promise.all([profileByHandle(db, handle), getViewer()]);
  if (!profile) notFound();
  const own = viewer?.id === profile.id;
  return (
    <div className="hero hero-mine">
      <h1 className="section-title mine-title">@{profile.handle}&apos;s 4</h1>
      {profile.picks.length ? <SongCards trackIds={profile.picks.map((p) => p.trackId)} /> : <p className="empty">No songs picked yet.</p>}
      <div className="mine-actions">
        {own ? (
          <Link href="/" className="button">
            Back to your songs
          </Link>
        ) : (
          <>
            <Link href={`/match/${profile.handle}`} className="button">
              How alike are our ears?
            </Link>
            <Link href="/" className="link">
              Pick your own 4
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
