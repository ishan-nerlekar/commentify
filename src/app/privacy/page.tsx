import Link from "next/link";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <main className="room">
      <header className="masthead">
        <Link href="/" className="wordmark">
          cuenote
        </Link>
      </header>
      <article className="thread prose">
        <h1 className="section-title">Privacy</h1>
        <p>Cuenote is a small personal project. This page says what it keeps and why.</p>
        <h2>When you sign in with Google</h2>
        <p>
          We receive your name, email address and profile photo. Your photo shows next to your comments. Your email is used only to sign you
          in and is never shown. Your name is never shown either: comments carry the handle you pick.
        </p>
        <h2>What we store</h2>
        <p>
          Your account, your handle, the comments you post (with the second of the song they point to, if any), the comments you like, and a
          sign-in session cookie. From Spotify we store only the ID of each song or album that has comments.
        </p>
        <h2>Spotify</h2>
        <p>
          Cuenote never asks you to sign in to Spotify and cannot see your Spotify account. Song details come from Spotify&apos;s public
          catalog, and the player is Spotify&apos;s own embed, which follows Spotify&apos;s privacy policy.
        </p>
        <h2>What we don&apos;t do</h2>
        <p>No ads, no tracking across sites, and your data is never sold or shared, or used to train AI models.</p>
        <h2>Deleting your data</h2>
        <p>
          You can delete any of your comments from its page. To delete your account and everything attached to it, email{" "}
          <a href="mailto:ishan.nerlekar@gmail.com">ishan.nerlekar@gmail.com</a>.
        </p>
      </article>
    </main>
  );
}
