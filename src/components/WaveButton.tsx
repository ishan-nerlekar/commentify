"use client";

import { useState, useTransition } from "react";
import { waveAction } from "@/app/actions";

export function WaveButton({ handle, label }: { handle: string; label: string }) {
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        className="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await waveAction(handle);
            setNote(r.ok ? (r.mutual ? "It's a match" : "Waved") : r.error);
          })
        }
      >
        {pending ? "Waving…" : `${label} 👋`}
      </button>
      {note && <span className="muted">{note}</span>}
    </>
  );
}
