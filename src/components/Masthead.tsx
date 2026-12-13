import Link from "next/link";
import { getViewer } from "@/lib/session";
import { OneTap } from "./OneTap";
import { SignInButton, SignOutButton } from "./SignIn";

export async function Masthead() {
  const viewer = await getViewer();
  return (
    <header className="masthead">
      <Link href="/" className="wordmark">
        cuenote
      </Link>
      <nav className="account" aria-label="Account">
        <Link href="/#rotation">On rotation</Link>
        {viewer?.handle && <Link href={`/u/${viewer.handle}`}>@{viewer.handle}</Link>}
        {viewer && !viewer.handle && <Link href="/welcome">Pick a handle</Link>}
        {viewer ? (
          <SignOutButton />
        ) : (
          <>
            <SignInButton className="link" label="Sign in" />
            <OneTap />
          </>
        )}
      </nav>
    </header>
  );
}
