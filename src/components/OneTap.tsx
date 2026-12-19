"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { authClient, googleClientId } from "@/lib/auth-client";

/** Google's one-tap prompt for signed-out visitors. New accounts go on to pick a handle, then come back. */
export function OneTap() {
  const router = useRouter();
  useEffect(() => {
    if (!googleClientId) return;
    // Wait until the opening has played, so Google's script doesn't compete with the page for bandwidth.
    const wait = setTimeout(() => {
      const next = location.pathname + location.search;
      authClient
        .oneTap({ fetchOptions: { onSuccess: () => router.push(`/welcome?next=${encodeURIComponent(next)}`) } })
        .catch(() => {}); // dismissed or blocked: the Sign in buttons still work
    }, 4000);
    return () => clearTimeout(wait);
  }, [router]);
  return null;
}
