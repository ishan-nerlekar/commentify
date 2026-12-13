"use client";

import { useState } from "react";
import { makeSongOfDay } from "@/app/actions";

/** Admins only: make this today's song of the day. */
export function SongOfDayButton({ trackId }: { trackId: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className="link" onClick={() => makeSongOfDay(trackId).then(setDone)} disabled={done}>
      {done ? "Song of the day ✓" : "Make song of the day"}
    </button>
  );
}
