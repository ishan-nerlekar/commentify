# Commentify

Every song and album on Spotify, with a comment section that plays along. Comments can be pinned to a second of the song; press play on the page and they surface as the song reaches them, with a timeline of every pinned moment. Likes, Top and Newest, share cards for X, and a home page of what's being discussed.

## How people get here

- **Swap the domain** in any Spotify link: `open.spotify.com/track/<id>` → `<your domain>/track/<id>` (also `/album/<id>`; `?si=` and `/intl-xx/` are handled).
- **Paste a link** (or search) in the box on the home page.
- **Android share menu:** install the site from Chrome's menu, then share a song from Spotify to Commentify.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in what you have; see below
npm run dev
```

With no `DATABASE_URL`, the app uses an embedded Postgres file in `.pglite/`, so it runs with no database to set up. Sign-in needs the Google keys; search needs the Spotify keys. Song pages work without either.

```bash
npm test        # unit tests (comments, likes, limits, Spotify helpers) against an in-memory Postgres
npm run build
```

## Set up for real

1. **Spotify app** — at https://developer.spotify.com/dashboard, create an app (Web API). No redirect URI needed: nobody signs in to Spotify here. Put the Client ID and Client Secret in `.env.local` yourself. The account that owns the app needs Spotify Premium.
2. **Google sign-in** — in Google Cloud Console, create an OAuth client (Web application) with these authorized redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://<your domain>/api/auth/callback/google`
3. **Database** — in your Vercel project, add Neon from the Marketplace. It sets `DATABASE_URL`. Migrations run on every Vercel build (`vercel.json`), so there's nothing to run by hand.
4. **Vercel env vars** — everything in `.env.example`. Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32`. Set `BETTER_AUTH_URL` to your production URL. Put your own email in `ADMIN_EMAILS` to delete any comment.

## Rules the code enforces

- Comments: 1–500 characters, plain text, at most 5 a minute and 100 a day per person. On songs, a comment can carry a moment (whole seconds, first hour); typing while the song plays pins it to where you started typing.
- One like per person per comment; counts can't drift (each like/unlike is one SQL statement).
- Top = most likes, ties newest first. Newest = most recent first.
- Handles: picked once after first sign-in, 3–20 of `a-z 0-9 _`. Google names are never shown.
- Spotify: song and album pages use the public oEmbed endpoint (no quota), cached 1 hour. Search uses the Web API, cached 10 minutes; on `QUOTA_EXCEEDED` it stops instead of retrying. Only Spotify ids are stored.

## Spotify's terms, briefly

Personal-tier apps are for personal, non-commercial use: no ads or payments. Don't put "Spotify" or anything starting with "Spot" in the name or domain. Spotify content isn't stored beyond ids and is never fed to an AI model. Attribution: the embedded Spotify player and the "Open in Spotify" link on each page.

## Design

A dark listening room lit by the record that's on. Each song page takes three colours from its cover (a near-black of the cover's hue, a raised surface, and its most vivid colour as the accent), and the cover itself, blurred, is the light source. The home page borrows the colours of the week's most-discussed song. One typeface, Archivo, squeezed to 62% width when it speaks loudly. The comment for the second that's playing, set like a cover line, is the one loud element on a song page.

## Playback

The player is Spotify's embed, driven through its iFrame API (`open.spotify.com/embed/iframe-api/v1`), which reports position and duration and lets the page seek. It uses no Web API quota and needs no Spotify login from visitors. Spotify decides what plays: typically the full song for people signed in to Spotify in that browser, and a preview for everyone else.
