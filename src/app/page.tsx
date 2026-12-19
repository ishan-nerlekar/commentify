import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Deck } from "@/components/Deck";
import { ChartRefresh } from "@/components/ChartRefresh";
import { Opening } from "@/components/Opening";
import { EditPicks, ShareMine } from "@/components/Mine";
import { Masthead } from "@/components/Masthead";
import { SignInButton } from "@/components/SignIn";
import { SongSearch } from "@/components/SongSearch";
import { SongPicker } from "@/components/SongPicker";
import { Twin } from "@/components/Twin";
import { Wall } from "@/components/Wall";
import { storedChart } from "@/lib/charts";
import { db } from "@/lib/db";
import { deckTracks } from "@/lib/deck";
import { mostDiscussed, topToday } from "@/lib/comments";
import { clock, count } from "@/lib/format";
import { getItem, search } from "@/lib/spotify/cached";
import { alsoPicked, getPicks, songOfTheDay } from "@/lib/picks";
import { getViewer } from "@/lib/session";
import { parseSpotifyLink } from "@/lib/spotify/links";
import type { Hit } from "@/lib/spotify/search";

const host = () => new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000").host;

export default function Home(props: PageProps<"/">) {
  return (
    <div className="room">
      <Opening />
      <Suspense fallback={<header className="masthead" />}>
        <Masthead />
      </Suspense>
      <Suspense fallback={<section className="hero" />}>
        <Personal />
      </Suspense>
      <Suspense fallback={null}>
        <Rotation />
      </Suspense>
      <main className="thread">
        <Suspense fallback={null}>
          <Results {...props} />
        </Suspense>
        <Suspense fallback={null}>
          <AlsoLoved />
        </Suspense>
        <Suspense fallback={null}>
          <TopToday />
        </Suspense>
        <section aria-labelledby="find-title" id="find" className="split">
          <h2 id="find-title" className="section-title">
            Find any song
          </h2>
          <div>
            <Suspense fallback={<SongSearch q="" />}>
              <Query {...props} />
            </Suspense>
            <p className="hint">
              On a Spotify link, swap <code>open.spotify.com</code> for <code>{host()}</code> to land on its notes.
            </p>
          </div>
        </section>
      </main>
      <footer className="colophon">
        <p className="colophon-mark" aria-hidden>
          cuenote
        </p>
        <p className="colophon-links">
          <span>Notes pinned to the second, on every song on Spotify.</span>
          <Link href="/privacy">Privacy</Link>
        </p>
      </footer>
    </div>
  );
}

/** Signed out: the opening and today's songs on the deck. Signed in: your 4 on the deck, or the picker if you have none. */
async function Personal() {
  await io();
  const viewer = await getViewer();
  const mine = viewer ? await getPicks(db, viewer.id) : [];

  if (viewer && !mine.length)
    return (
      <section className="hero" aria-labelledby="pick-title">
        <div className="deck deck-picker">
          <div className="lcd">
            <p className="lcd-top">
              <span className="lcd-label">INSERT 4 SONGS</span>
              <span>TRACK 00 OF 04</span>
            </p>
            <p className="lcd-note">Songs you&apos;d play on repeat. Then meet the stranger whose ears match yours.</p>
          </div>
          <SongPicker />
        </div>
        <div className="hero-foot">
          <h1 id="pick-title" className="hero-title">
            Pick 4 songs you&apos;d play on repeat.
          </h1>
        </div>
      </section>
    );

  if (viewer)
    return (
      <section className="hero" aria-labelledby="mine-title">
        <Deck tracks={await deckTracks(mine, "YOUR")} intro action="Open this song" />
        <div className="hero-foot">
          <h1 id="mine-title" className="hero-title">
            Your 4
          </h1>
          <div className="mine-actions">
            <ShareMine handle={viewer.handle} />
            <EditPicks
              initial={await Promise.all(
                mine.map(async (p) => {
                  const it = await getItem("track", p.trackId);
                  return { id: p.trackId, name: it?.title ?? "Untitled", artists: p.artists, image: it?.thumbnail ?? null };
                }),
              )}
            />
          </div>
        </div>
        <Twin />
      </section>
    );

  // Today's song first, then the week's most-discussed songs, then the world's most-played songs to fill the deck.
  const [sotd, discussed, chart] = await Promise.all([songOfTheDay(db), mostDiscussed(db, 7, 12), storedChart("songs", 4).then((c) => c.items)]);
  const rank = new Map(chart.map((c) => [c.id, c.rank]));
  const ids = [...new Set([...(sotd ? [sotd] : []), ...discussed.filter((d) => d.type === "track").map((d) => d.id), ...chart.map((c) => c.id)])].slice(0, 4);
  const tracks = await deckTracks(ids.map((trackId) => ({ trackId })));
  for (const t of tracks) if (t.label === "NO NOTES YET" && rank.has(t.id)) t.label = `NO. ${rank.get(t.id)} WORLDWIDE`;
  if (sotd && tracks[0]) tracks[0].label = tracks[0].label === "HOT AT" ? "SONG OF THE DAY" : tracks[0].label;

  return (
    <section className="hero" aria-labelledby="opening-title">
      {tracks.length > 0 && <Deck tracks={tracks} intro action="Mark your second" />}
      <div className="hero-foot">
        <h1 id="opening-title" className="hero-title">
          Every song has a second that gets you.
        </h1>
        <div className="hero-cta">
          <p>Pick 4 songs, mark your seconds, and meet the stranger who felt the same ones.</p>
          <SignInButton label="Find your second" />
        </div>
      </div>
    </section>
  );
}

/** The world's most-played albums this week on a wall that turns as you scroll, with their note counts here. */
async function Rotation() {
  await io(); // live data, never part of the prerendered shell
  const [{ items: chart, stale: albumsStale }, { stale: songsStale }, discussed] = await Promise.all([
    storedChart("albums"),
    storedChart("songs", 0),
    mostDiscussed(db, 7, 100),
  ]);
  const stale = albumsStale || songsStale; // one refresh covers both charts
  if (chart.length < 4) return stale ? <ChartRefresh /> : null;
  const notes = new Map(discussed.filter((d) => d.type === "album").map((d) => [d.id, d.count]));
  return (
    <>
      {stale && <ChartRefresh />}
      <Wall
        title="Top albums worldwide this week"
        items={chart.map((a) => ({
          href: `/album/${a.id}`,
          title: a.title,
          image: a.image,
          caption: `NO. ${a.rank}${notes.get(a.id) ? `  ${count(notes.get(a.id)!, "note").toUpperCase()}` : ""}`,
        }))}
      />
    </>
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

async function TopToday() {
  await io();
  const top = await topToday(db);
  if (!top.length) return <p className="empty">Quiet so far today. Find a song below and leave the first note.</p>;
  const items = await Promise.all(top.map((c) => getItem(c.targetType, c.targetId)));
  return (
    <section aria-labelledby="today">
      <h2 id="today" className="section-title">
        Top notes today
      </h2>
      <ul className="today">
        {top.map((c, i) => (
          <li key={c.id}>
            <Link href={`/${c.targetType}/${c.targetId}?c=${c.id}`}>
              {c.atMs != null && <span className="stamp">{clock(c.atMs)}</span>}
              <blockquote>{c.body}</blockquote>
              <span className="muted">
                @{c.handle ?? "listener"} on {items[i]?.title ?? "a song"}, {count(c.likeCount, "like")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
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
