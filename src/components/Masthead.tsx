import Link from "next/link";
import { getViewer } from "@/lib/session";
import { SignInButton, SignOutButton } from "./SignIn";

export async function Masthead() {
  const viewer = await getViewer();
  return (
    <header className="masthead">
      <Link href="/" className="wordmark">
        Cuenote
      </Link>
      <div className="account">
        {viewer?.handle && <Link href={`/u/${viewer.handle}`}>@{viewer.handle}</Link>}
        {!viewer?.handle && viewer && !viewer.isAnonymous && <Link href="/welcome">Pick a handle</Link>}
        {viewer?.isAnonymous ? (
          // Guests keep everything when they sign in with Google.
          viewer.handle && <SignInButton className="link" label="Keep it on other devices" />
        ) : viewer ? (
          <SignOutButton />
        ) : (
          <SignInButton className="link" label="Sign in" />
        )}
      </div>
    </header>
  );
}
