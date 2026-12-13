import Link from "next/link";
import { cacheLife } from "next/cache";
import { recentNotes } from "@/lib/comments";
import { db } from "@/lib/db";
import { clock } from "@/lib/format";
import { getItem } from "@/lib/spotify/cached";

async function tickerLines() {
  "use cache";
  cacheLife("minutes");
  const notes = await recentNotes(db);
  const titles = await Promise.all(notes.map((n) => getItem(n.targetType, n.targetId)));
  return notes.map((n, i) => ({
    id: n.id,
    href: `/${n.targetType}/${n.targetId}?c=${n.id}`,
    text: `@${n.handle ?? "listener"} at ${clock(n.atMs!)} of ${titles[i]?.title ?? "a song"}`,
    body: n.body,
  }));
}

/** The bar along the bottom of every page: what people are writing right now, as it scrolls past. */
export async function Transport() {
  const lines = await tickerLines();
  return (
    <aside className="transport" aria-label="Latest notes">
      <span className="transport-live">Live</span>
      <div className="transport-ticker">
        {lines.length ? (
          <ul style={{ animationDuration: `${lines.length * 7}s` }}>
            {[...lines, ...lines].map((l, i) => (
              <li key={`${l.id}-${i}`} aria-hidden={i >= lines.length || undefined}>
                <Link href={l.href} tabIndex={i >= lines.length ? -1 : undefined}>
                  <span className="transport-who">{l.text}</span> “{l.body}”
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>Every note here is pinned to a second of a song. Be the first to leave one.</p>
        )}
      </div>
      <Link href="/#find" className="transport-cta">
        Find a song
      </Link>
    </aside>
  );
}
