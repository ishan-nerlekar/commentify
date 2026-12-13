"use client";

import Link from "next/link";
import { useState } from "react";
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

/** Share links for your 4 songs and for taste match. */
export function ShareMine({ handle }: { handle: string | null }) {
  const [note, setNote] = useState<string | null>(null);

  async function share(path: string, text: string) {
    const url = `${location.origin}${path}`;
    if (navigator.share) return navigator.share({ url, text }).catch(() => {});
    await navigator.clipboard.writeText(url);
    setNote("Link copied");
    setTimeout(() => setNote(null), 2000);
  }

  // The 9:16 image goes straight into the share sheet (Instagram, WhatsApp…) where files can be shared; otherwise it downloads.
  async function story() {
    setNote("Making your story…");
    const blob = await fetch(`/u/${handle}/story`).then((r) => (r.ok ? r.blob() : null));
    if (!blob) return setNote("Pick your songs first.");
    const file = new File([blob], `cuenote-${handle}.png`, { type: "image/png" });
    setNote(null);
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  if (!handle)
    return (
      <Link href="/welcome" className="button">
        Pick a handle to get your link
      </Link>
    );

  return (
    <div className="share-row">
      <button type="button" className="button" onClick={() => share(`/u/${handle}`, "My 4 songs on Cuenote")}>
        Share my 4
      </button>
      <button type="button" className="button quiet-inline" onClick={story}>
        Story
      </button>
      <button type="button" className="button quiet-inline" onClick={() => share(`/match/${handle}`, "How alike are our ears?")}>
        How alike are our ears?
      </button>
      {note && <span className="muted">{note}</span>}
    </div>
  );
}
