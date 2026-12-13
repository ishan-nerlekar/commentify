"use client";

import { authClient } from "@/lib/auth-client";

export function signIn() {
  const next = location.pathname + location.search;
  return authClient.signIn.social({ provider: "google", callbackURL: `/welcome?next=${encodeURIComponent(next)}` });
}

export function SignInButton({ className = "button" }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={signIn}>
      Sign in with Google
    </button>
  );
}

export function SignOutButton() {
  return (
    <button type="button" className="link" onClick={() => authClient.signOut().then(() => location.reload())}>
      Sign out
    </button>
  );
}
