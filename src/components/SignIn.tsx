"use client";

import { authClient } from "@/lib/auth-client";

export function signIn() {
  const next = location.pathname + location.search;
  return authClient.signIn.social({ provider: "google", callbackURL: `/welcome?next=${encodeURIComponent(next)}` });
}

export function SignInButton({ className = "button", label = "Sign in with Google" }: { className?: string; label?: string }) {
  return (
    <button type="button" className={className} onClick={signIn}>
      {label}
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
