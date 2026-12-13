import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { EditPicks, ShareMine } from "@/components/Mine";
import { Masthead } from "@/components/Masthead";
import { SongCards } from "@/components/SongCards";
import { SongSearch } from "@/components/SongSearch";
import { SongPicker } from "@/components/SongPicker";
import { Opening } from "@/components/Opening";
import { Twin } from "@/components/Twin";
import { CoverArc } from "@/components/CoverArc";
import { db } from "@/lib/db";
import { mostDiscussed, topToday } from "@/lib/comments";
import { clock, count } from "@/lib/format";
import { getItem, getPalette, search } from "@/lib/spotify/cached";
import { paletteVars } from "@/lib/palette";
import { alsoPicked, getPicks, hottestMoments, songOfTheDay } from "@/lib/picks";
import { getViewer } from "@/lib/session";
import { parseSpotifyLink } from "@/lib/spotify/links";
import type { Hit } from "@/lib/spotify/search";

const host = () => new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").host;

export default function Home(props: PageProps<"/">) {
  return (
    <div className="room">
      <Suspense fallback={null}>
        <Ambient />
      </Suspense>
      <Suspense fallback={<header className="masthead" />}>
        <Masthead />
      </Suspense>
      <Suspense fallback={<div className="hero" />}>
        <Personal />
      </Suspense>
      <main className="thread wide">
        <Suspense fallback={null}>
          <Results {...props} />
        </Suspense>
        <Suspense fallback={null}>
          <TodaysSong />
        </Suspense>
        <Suspense fallback={null}>
          <AlsoLoved />
        </Suspense>
        <Suspense fallback={<p className="empty">Loading what people are talking about…</p>}>
          <Trending />
        </Suspense>
        <section aria-labelledby="find" className="split">
          <h2 id="find" className="section-title">
            Find any song
          </h2>
          <div>
            <Suspense fallback={<SongSearch q="" />}>
              <Query {...props} />
            </Suspense>
            <p className="hint">
              On a Spotify link, swap <code>open.spotify.com</code> for <code>{host()}</code> to land on its comments.
            </p>
          </div>
        </section>
      </main>
      <footer className="colophon">
        <p className="colophon-mark" aria-hidden>
          Cuenote
        </p>
        <p className="colophon-links">
          <span>Notes pinned to the second, on every song on Spotify.</span>
          <Link href="/privacy">Privacy</Link>
        </p>
      </footer>
    </div>
  );
}

/** First visit: pick 4 songs. After that: your songs, with what everyone felt in them. */
async function Personal() {
  const viewer = await getViewer();
  const mine = viewer ? await getPicks(db, viewer.id) : [];
  if (!viewer) return <Opening />;
  if (!mine.length)
    return (
      <div className="hero">
        <h1 className="home-title">Pick 4 songs you&apos;d play on repeat.</h1>
        <p className="lede">Then find the stranger whose ears match yours.</p>
        <SongPicker />
      </div>
    );
  const items = await Promise.all(mine.map((p) => getItem("track", p.trackId)));
  const initial = mine.map((p, i) => ({ id: p.trackId, name: items[i]?.title ?? "Untitled", artists: p.artists, image: items[i]?.thumbnail ?? null }));
  return (
    <div className="hero hero-mine">
      <h1 className="section-title mine-title">Your 4</h1>
      <SongCards trackIds={mine.map((p) => p.trackId)} seconds={Object.fromEntries(mine.map((p) => [p.trackId, p.atMs]))} />
      <div className="mine-actions">
        <ShareMine handle={viewer!.handle} />
        <EditPicks initial={initial} />
      </div>
      <Twin />
    </div>
  );
}

/** One song everyone listens to today. */
async function TodaysSong() {
  await io();
  const id = await songOfTheDay(db);
  if (!id) return null;
  const [item, moments] = await Promise.all([getItem("track", id), hottestMoments(db, [id])]);
  const m = moments[id];
  return (
    <section aria-labelledby="sotd">
      <h2 id="sotd" className="section-title">
        Song of the day
      </h2>
      <Link href={`/track/${id}`} className="sotd">
        {item?.thumbnail ? <img src={item.thumbnail} alt="" /> : <span className="cover-blank" />}
        <span>
          <strong>{item?.title ?? "Today's song"}</strong>
          {m ? (
            <span className="song-card-moment">
              <span className="stamp">{clock(m.atMs)}</span> {m.body}
            </span>
          ) : (
            <span className="muted">Everyone&apos;s listening to this one today. Be the first to react.</span>
          )}
          <span className="button">Listen and react</span>
        </span>
      </Link>
    </section>
  );
}

/** Songs picked by people who share one of your picks. */
async function AlsoLoved() {
  const viewer = await getViewer();
  if (!viewer) return null;
  const [mine, also] = await Promise.all([getPicks(db, viewer.id), alsoPicked(db, viewer.id)]);
  if (!mine.length || !also.length) return null;
  const [first, items] = await Promise.all([getItem("track", mine[0].trackId), Promise.all(also.map((a) => getItem("track", a.trackId)))]);
  return (
    <section aria-labelledby="also">
      <h2 id="also" className="section-title">
        Loved by people who also picked {first?.title ?? "your songs"}
      </h2>
      <ul className="shelf">
        {also.map((a, i) => (
          <li key={a.trackId}>
            <Link href={`/track/${a.trackId}`}>
              {items[i]?.thumbnail ? <img src={items[i]!.thumbnail!} alt="" /> : <span className="cover-blank" />}
              <strong>{items[i]?.title ?? "Untitled"}</strong>
              <span className="muted">{count(a.count, "listener")} in common</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The page takes its light from today's song, or this week's most-discussed cover. */
async function Ambient() {
  await io();
  const sotd = await songOfTheDay(db);
  const [first] = sotd ? [{ type: "track" as const, id: sotd }] : await mostDiscussed(db, 7, 1);
  const item = first ? await getItem(first.type, first.id) : null;
  if (!item?.thumbnail) return null;
  const palette = await getPalette(item.thumbnail);
  return (
    <>
      <style>{`.room{${paletteVars(palette)}}`}</style>
      <img className="ambient" src={item.thumbnail} alt="" aria-hidden />
    </>
  );
}

async function Query({ searchParams }: PageProps<"/">) {
  const q = (await searchParams).q;
  return <SongSearch q={typeof q === "string" ? q : ""} />;
}

async function Results({ searchParams }: PageProps<"/">) {
  const raw = (await searchParams).q;
  const q = typeof raw === "string" ? raw.trim() : "";
  if (!q) return null;
  const link = parseSpotifyLink(q);
  if (link) redirect(`/${link.type}/${link.id}`);

  const r = await search(q);
  if (!r.ok)
    return (
      <p className="notice">
        {r.reason === "quota" ? "Search is resting for now. Paste a Spotify link instead." : "Search isn't reachable right now. Paste a Spotify link instead."}
      </p>
    );
  if (!r.tracks.length && !r.albums.length) return <p className="notice">Nothing on Spotify matches “{q}”. Check the spelling or paste a link.</p>;
  return (
    <section className="results" aria-label="Search results">
      <HitList title="Songs" type="track" hits={r.tracks} />
      <HitList title="Albums" type="album" hits={r.albums} />
    </section>
  );
}

function HitList({ title, type, hits }: { title: string; type: "track" | "album"; hits: Hit[] }) {
  if (!hits.length) return null;
  return (
    <div>
      <h2 className="section-title">{title}</h2>
      <ul className="hits">
        {hits.map((h) => (
          <li key={h.id}>
            <Link href={`/${type}/${h.id}`} className="hit">
              {h.image ? <img src={h.image} alt="" width={56} height={56} /> : <span className="cover-blank" />}
              <span>
                <strong>{h.name}</strong>
                <span className="muted">{h.artists}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

async function Trending() {
  await io(); // live data, never part of the prerendered shell
  const [discussed, top] = await Promise.all([mostDiscussed(db, 7, 12), topToday(db)]);
  if (!discussed.length && !top.length)
    return <p className="empty">Quiet so far this week. Find a song below and start the first thread.</p>;
  const items = await Promise.all(discussed.map((d) => getItem(d.type, d.id)));
  const topItems = await Promise.all(top.map((c) => getItem(c.targetType, c.targetId)));
  return (
    <>
      {discussed.length >= 5 ? (
        <CoverArc
          title="Most discussed this week"
          items={discussed.map((d, i) => ({ href: `/${d.type}/${d.id}`, title: items[i]?.title ?? "Untitled", image: items[i]?.thumbnail ?? null, note: count(d.count, "comment") }))}
        />
      ) : (
        discussed.length > 0 && (
          <section aria-labelledby="discussed">
            <h2 id="discussed" className="section-title">
              Most discussed this week
            </h2>
            <ul className="shelf">
              {discussed.map((d, i) => (
                <li key={d.id}>
                  <Link href={`/${d.type}/${d.id}`}>
                    {items[i]?.thumbnail ? <img src={items[i]!.thumbnail!} alt="" /> : <span className="cover-blank" />}
                    <strong>{items[i]?.title ?? "Untitled"}</strong>
                    <span className="muted">{count(d.count, "comment")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      )}
      {top.length > 0 && (
        <section aria-labelledby="today">
          <h2 id="today" className="section-title">
            Top comments today
          </h2>
          {/* Sweet Tape-style band: the day's lines slide past as you scroll. Decorative; the list below is the content. */}
          <div className="tape" aria-hidden>
            <p>
              {[...top, ...top].map((c, i) => (
                <span key={i}>{c.body}</span>
              ))}
            </p>
          </div>
          <ul className="today">
            {top.map((c, i) => (
              <li key={c.id}>
                <Link href={`/${c.targetType}/${c.targetId}?c=${c.id}`}>
                  <blockquote>{c.body}</blockquote>
                  <span className="muted">
                    @{c.handle ?? "listener"} on {topItems[i]?.title ?? "a song"}
                    {c.atMs != null && ` at ${clock(c.atMs)}`}, {count(c.likeCount, "like")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
