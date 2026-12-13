# Commentify Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Instagram-style comment sections for every Spotify song and album, with likes, Top/Newest, share cards and a trending home page.

**Architecture:** One Next.js 16 app (App Router, Cache Components). Postgres via Drizzle (postgres.js when `DATABASE_URL` is set, an embedded PGlite file otherwise, so local dev and tests need no database server). Better Auth with Google. Spotify: oEmbed for song/album pages, Web API search (Client Credentials) for search. All comment rules live in one service module that takes the db as an argument, so tests run it against PGlite.

**Tech Stack:** Next.js 16.5, React 19, TypeScript, drizzle-orm 0.45, postgres.js, @electric-sql/pglite, better-auth 1.7, vitest 5, next/og.

**Spec:** the "Song comments design" doc, summarized in README.md.

## Global Constraints

- Comment body: trimmed, 1–500 characters, line breaks kept, links rendered as plain text.
- Limits per user: 5 comments per minute, 100 per day, counted from the comments table. No like limit.
- Top = like_count desc, then created_at desc. Newest = created_at desc. Page size 20.
- Handle: 3–20 chars of `[a-z0-9_]`, unique, picked once after first sign-in. Full names never shown.
- Admins: emails listed in `ADMIN_EMAILS` (comma-separated) may delete any comment.
- Spotify: Web API only for `/v1/search` (type `track,album`, limit ≤ 10, the Personal spec max). oEmbed (`https://open.spotify.com/oembed`) for pages, cached 1 hour; search cached 10 minutes. Only Spotify ids stored. On 429 with reason `QUOTA_EXCEEDED`: stop, no retry. Other 429: wait `Retry-After`, at most 3 retries.
- Spotify Client Secret never reaches the browser. Never use "Spotify" or "Spot…" in the product name.
- Commits authored as Ishan only, no AI co-author or attribution lines.

## Review Focus

- A Spotify link with `?si=`, `/intl-xx/`, a `spotify:track:` URI, or surrounding text must still resolve to the right page; garbage must fall back to a search. (Task 2 tests.)
- Double-tapping like, or two tabs liking at once, must never drift `like_count` from the likes table. (Task 3 tests.)
- Oversized, empty or whitespace-only comments, and posting without a handle, are refused server-side. (Task 3 tests.)
- oEmbed failure (Spotify down, unknown id) shows comments with "Song details unavailable right now" rather than crashing; unknown id with no comments → 404. (Task 2 tests, Task 5.)
- Deleting someone else's comment is refused unless the actor is an admin. (Task 3 tests.)

---

### Task 1: Database and auth foundation

**Files:** Create `src/lib/db/schema.ts`, `src/lib/db/index.ts`, `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/app/api/auth/[...all]/route.ts`, `drizzle.config.ts`, `drizzle/` (generated), `tests/helpers.ts`.

**Interfaces — Produces:**
- `schema.ts`: Better Auth tables `user` (+ `handle text unique`), `session`, `account`, `verification`; `comments(id uuid pk default random, targetType text, targetId text, userId text fk→user cascade, body text, likeCount int default 0, createdAt timestamptz default now)` with indexes `(targetType,targetId,likeCount desc,createdAt desc)` and `(targetType,targetId,createdAt desc)`; `commentLikes(commentId fk cascade, userId fk cascade, createdAt, pk(commentId,userId))`.
- `index.ts`: `export const db` (postgres.js if `DATABASE_URL`, else PGlite at `.pglite/` with migrations applied on first use); `export type DB`.
- `tests/helpers.ts`: `freshDb(): Promise<DB>` — in-memory PGlite with migrations; `makeUser(db, handle?): Promise<{id:string}>`.

- [ ] Generate migration with `npx drizzle-kit generate`; `freshDb()` applies it. Verify: `npx vitest run` runs an empty smoke test that inserts a user.

### Task 2: Spotify helpers

**Files:** Create `src/lib/spotify/links.ts`, `src/lib/spotify/oembed.ts`, `src/lib/spotify/search.ts`, `src/lib/spotify/cached.ts`; Test `tests/spotify.test.ts`.

**Interfaces — Produces:**
- `type Target = { type: "track" | "album"; id: string }` (id = 22 chars `[A-Za-z0-9]`).
- `parseSpotifyLink(input: string): Target | null`.
- `fetchOEmbed(t: Target, f = fetch): Promise<{ title: string; thumbnail: string | null } | null>` (null on any failure).
- `searchSpotify(q: string, f = fetch): Promise<{ ok: true; tracks: Hit[]; albums: Hit[] } | { ok: false; reason: "quota" | "unavailable" }>` where `Hit = { id, name, artists: string, image: string | null }`. Token via Client Credentials, cached in module scope until expiry.
- `cached.ts`: `getItem(t)` and `search(q)` — `'use cache'` wrappers with `cacheLife` 1 h / 10 min.

- [ ] Tests: `parseSpotifyLink` on `https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc`, `.../intl-de/album/<id>`, `spotify:track:<id>`, `listen https://open.spotify.com/track/<id> !!`, `hello` → null, wrong-length id → null. `fetchOEmbed` returns null on 404 and on thrown fetch. `searchSpotify`: QUOTA_EXCEEDED 429 → `{ok:false,reason:"quota"}` after exactly one search call; plain 429 with `Retry-After: 0` then 200 → ok; three 429s → unavailable.

### Task 3: Comment service

**Files:** Create `src/lib/comments.ts`; Test `tests/comments.test.ts`.

**Interfaces — Produces:**
- `type CommentView = { id, body, likeCount, createdAt: Date, handle, image: string|null, userId, likedByViewer: boolean }`.
- `listComments(db, t: Target, sort: "top"|"new", offset: number, viewerId?: string): Promise<CommentView[]>` (20 per page).
- `countComments(db, t): Promise<number>`; `getComment(db, id, viewerId?): Promise<(CommentView & Target-ish fields targetType/targetId) | null>`.
- `postComment(db, user: {id, handle|null}, t, body): Promise<{ok:true; comment: CommentView} | {ok:false; error: string}>`.
- `toggleLike(db, userId, commentId): Promise<{liked: boolean; likeCount: number}>` — single SQL statement per direction (CTE insert…on conflict do nothing / delete…returning, then update count by rows affected).
- `deleteComment(db, actor: {id, email}, commentId, adminEmails: string[]): Promise<boolean>`.
- `mostDiscussed(db, days = 7, limit = 8)`, `topToday(db, limit = 6)`.
- `setHandle(db, userId, raw): Promise<{ok:true}|{ok:false;error}>` and `suggestHandle(name: string): string`.

- [ ] Tests: ordering (Top ties → newer first; Newest), body rules (empty, spaces, 501 chars refused; 500 ok; trimmed), no handle refused, 6th comment within a minute refused, like twice toggles back to 0, concurrent `Promise.all` of two likes by different users → 2, delete by stranger false, by author true (likes gone), by admin true, handle validation and uniqueness.

### Task 4: Server actions and sign-in flow

**Files:** Create `src/app/actions.ts`, `src/lib/session.ts`, `src/app/welcome/page.tsx`.

**Interfaces — Produces:** `getViewer(): Promise<{id,email,handle,image}|null>`; actions `loadMore(t, sort, offset)`, `post(t, body)`, `like(commentId)`, `remove(commentId)`, `pickHandle(formData)`; each re-checks the session and calls Task 3.

- [ ] Verified by `npm run build` and the e2e smoke in Task 7.

### Task 5: Pages and design

**Files:** `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx` (home: box, search results, most discussed, top today), `src/app/[type]/[id]/page.tsx`, `src/app/c/[id]/page.tsx`, `src/components/*`.

- [ ] Design per the plan in README (sleeve blue, label yellow, Archivo widths). Verify with screenshots at 390 px and 1280 px.

### Task 6: Sharing and Spotify entry points

**Files:** `src/app/[type]/[id]/opengraph-image.tsx`, `src/app/c/[id]/opengraph-image.tsx`, `src/lib/card.tsx`, `src/app/manifest.ts`, `src/app/share/route.ts`, `next.config.ts` (redirect `/intl-:lang/:type(track|album)/:id` → `/:type/:id`).

- [ ] Verify: `/share?text=https://open.spotify.com/track/<id>` redirects to `/track/<id>`; OG routes return a 1200×630 PNG.

### Task 7: Verify

- [ ] `npx vitest run`, `npm run lint`, `npm run build` all pass; screenshots reviewed; README lists setup steps (Google OAuth client, Spotify app, Neon, env vars).
