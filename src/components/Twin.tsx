import Link from "next/link";
import { db } from "@/lib/db";
import { clock } from "@/lib/format";
import { getViewer } from "@/lib/session";
import { getItem } from "@/lib/spotify/cached";
import { findTwin, wavesFor } from "@/lib/twins";
import { SongCards } from "./SongCards";
import { WaveButton } from "./WaveButton";

const title = (a: string) => a.replace(/\b\w/g, (c) => c.toUpperCase());

/** Your audio twin: the closest ears on Cuenote, why, and a wave that turns into a match when it's returned. */
export async function Twin() {
  const viewer = await getViewer();
  if (!viewer?.handle) return null;
  const [twin, waved] = await Promise.all([findTwin(db, viewer.id), wavesFor(db, viewer.id)]);
  const inbound = waved.filter((w) => w.handle !== twin?.handle);

  return (
    <section aria-labelledby="twin" className="twin">
      <h2 id="twin" className="section-title">
        Your audio twin
      </h2>
      {twin ? <TwinCard twin={twin} /> : <p className="empty">No twin yet. You&apos;re early: share your 4, and the first person whose songs overlap with yours becomes your twin.</p>}
      {inbound.length > 0 && (
        <div className="waved">
          <h3 className="waved-title">Waved at you</h3>
          <ul>
            {inbound.map((w) => (
              <li key={w.handle}>
                <Link href={`/match/${w.handle}`}>@{w.handle}</Link>
                {w.mutual ? <span className="muted">You both waved</span> : <WaveButton handle={w.handle} label="Wave back" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

async function TwinCard({ twin }: { twin: NonNullable<Awaited<ReturnType<typeof findTwin>>> }) {
  const [shared, momentSongs] = await Promise.all([
    Promise.all(twin.sharedTracks.map((id) => getItem("track", id))),
    Promise.all(twin.sharedMoments.slice(0, 2).map((m) => getItem("track", m.trackId))),
  ]);
  const mutual = twin.iWaved && twin.wavedAtMe;
  return (
    <div className="twin-card">
      <p className="match-score">{twin.score}%</p>
      <p className="twin-name">
        <Link href={`/u/${twin.handle}`}>@{twin.handle}</Link>
      </p>
      <ul className="match-reasons">
        {twin.sharedTracks.map((id, i) => (
          <li key={id}>You both picked {shared[i]?.title ?? "the same song"}</li>
        ))}
        {twin.sharedArtists.slice(0, 3).map((a) => (
          <li key={a}>You both love {title(a)}</li>
        ))}
        {twin.sharedMoments.slice(0, 2).map((m, i) => (
          <li key={`${m.trackId}-${m.atMs}`}>
            You both felt {clock(m.atMs)} in {momentSongs[i]?.title ?? "the same song"}
          </li>
        ))}
      </ul>
      <div className="mine-actions">
        {mutual ? (
          <span className="twin-mutual">You both waved. Say hi on a song you share.</span>
        ) : twin.iWaved ? (
          <span className="muted">Waved. If @{twin.handle} waves back, you&apos;re a match.</span>
        ) : (
          <WaveButton handle={twin.handle} label={twin.wavedAtMe ? `@${twin.handle} waved at you. Wave back` : "Wave"} />
        )}
        <Link href={`/match/${twin.handle}`} className="link">
          Compare your ears
        </Link>
      </div>
      {mutual && twin.sharedTracks[0] && (
        <div className="twin-songs">
          <SongCards trackIds={twin.sharedTracks.slice(0, 2)} />
        </div>
      )}
    </div>
  );
}
