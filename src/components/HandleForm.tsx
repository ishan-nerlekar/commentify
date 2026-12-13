"use client";

import { useActionState } from "react";
import { pickHandle } from "@/app/actions";

export function HandleForm({ suggestion, next }: { suggestion: string; next: string }) {
  const [error, action, pending] = useActionState(pickHandle, null);
  return (
    <form action={action} className="search">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="handle" className="visually-hidden">
        Handle
      </label>
      <input id="handle" name="handle" defaultValue={suggestion} minLength={3} maxLength={21} autoComplete="off" required />
      <button className="button" disabled={pending}>
        {pending ? "Saving…" : "Save handle"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
