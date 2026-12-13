import Link from "next/link";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Masthead } from "@/components/Masthead";
import { db } from "@/lib/db";
import { mostDiscussed, topToday } from "@/lib/comments";
import { clock, count } from "@/lib/format";
import { getItem, getPalette, search } from "@/lib/spotify/cached";
import { paletteVars } from "@/lib/palette";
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
      <div className="hero">
        <h1 className="home-title">Hear what everyone felt at 2:10.</h1>
        <p className="lede">Comments pinned to the second they&apos;re about. Play a song and they surface as it plays.</p>
        <Suspense fallback={<SearchBox q="" />}>
          <Query {...props} />
        </Suspense>
        <p className="hint">
          On a Spotify link, swap <code>open.spotify.com</code> for <code>{host()}</code> to land on its comments.
        </p>
      </div>
      <main className="thread wide">
        <Suspense fallback={null}>
          <Results {...props} />
        </Suspense>
        <Suspense fallback={<p className="empty">Loading what people are talking about…</p>}>
          <Trending />
        </Suspense>
        <p className="footer">
          <Link href="/privacy" className="link">
            Privacy
          </Link>
        </p>
      </main>
    </div>
  );
}

/** The page takes its light from this week's most-discussed cover. */
async function Ambient() {
  await io();
  const [first] = await mostDiscussed(db, 7, 1);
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

function SearchBox({ q }: { q: string }) {
  return (
    <form className="search" action="/" role="search">
      <label htmlFor="q" className="visually-hidden">
        Search a song or album, or paste a Spotify link
      </label>
      <input id="q" name="q" defaultValue={q} placeholder="Search a song or paste a Spotify link" autoComplete="off" maxLength={250} />
      <button className="button">Search</button>
    </form>
  );
}

async function Query({ searchParams }: PageProps<"/">) {
  const q = (await searchParams).q;
  return <SearchBox q={typeof q === "string" ? q : ""} />;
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
  const [discussed, top] = await Promise.all([mostDiscussed(db), topToday(db)]);
  if (!discussed.length && !top.length)
    return <p className="empty">Quiet so far this week. Paste a link above and start the first thread.</p>;
  const items = await Promise.all(discussed.map((d) => getItem(d.type, d.id)));
  const topItems = await Promise.all(top.map((c) => getItem(c.targetType, c.targetId)));
  return (
    <>
      {discussed.length > 0 && (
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
      )}
      {top.length > 0 && (
        <section aria-labelledby="today">
          <h2 id="today" className="section-title">
            Top comments today
          </h2>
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
