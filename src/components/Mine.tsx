"use client";

import { useState, useTransition } from "react";
import { setHandleAction } from "@/app/actions";
import { randomHandle } from "@/lib/format";
import { SongPicker, type Picked } from "./SongPicker";

export function EditPicks({ initial }: { initial: Picked[] }) {
  const [open, setOpen] = useState(false);
  return open ? (
    <div className="edit-picks">
      <SongPicker initial={initial} onDone={() => setOpen(false)} />
    </div>
  ) : (
    <button type="button" className="link" onClick={() => setOpen(true)}>
      Change my 4
    </button>
  );
}

/** Share links for your 4 songs and for taste match. A guest picks a handle first, since the link is built from it. */
export function ShareMine({ handle: initial }: { handle: string | null }) {
  const [handle, setHandle] = useState(initial);
  const [draft, setDraft] = useState(randomHandle);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  async function share(path: string, text: string) {
    const url = `${location.origin}${path}`;
    if (navigator.share) return navigator.share({ url, text }).catch(() => {});
    await navigator.clipboard.writeText(url);
    setNote("Link copied");
    setTimeout(() => setNote(null), 2000);
  }

  if (!handle)
    return (
      <form
        className="handle-row"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await setHandleAction(draft);
            if (r.ok) setHandle(draft.trim().replace(/^@/, "").toLowerCase());
            else setNote(r.error);
          });
        }}
      >
        <label htmlFor="share-handle">Your link: /u/</label>
        <input id="share-handle" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={21} autoComplete="off" />
        <button className="button" disabled={pending}>
          Get my link
        </button>
        {note && <span className="error">{note}</span>}
      </form>
    );

  return (
    <div className="share-row">
      <button type="button" className="button" onClick={() => share(`/u/${handle}`, "My 4 songs on Cuenote")}>
        Share my 4
      </button>
      <button type="button" className="button quiet-inline" onClick={() => share(`/match/${handle}`, "How alike are our ears?")}>
        How alike are our ears?
      </button>
      {note && <span className="muted">{note}</span>}
    </div>
  );
}
