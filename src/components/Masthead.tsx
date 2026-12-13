import Link from "next/link";
import { getViewer } from "@/lib/session";
import { SignInButton, SignOutButton } from "./SignIn";

export async function Masthead() {
  const viewer = await getViewer();
  return (
    <header className="masthead">
      <Link href="/" className="wordmark">
        Commentify
      </Link>
      <div className="account">
        {viewer ? (
          <>
            {viewer.handle ? <span>@{viewer.handle}</span> : <Link href="/welcome">Pick a handle</Link>}
            <SignOutButton />
          </>
        ) : (
          <SignInButton className="link" />
        )}
      </div>
    </header>
  );
}
