"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteAction, likeAction, loadComments, postAction, setHandleAction } from "@/app/actions";
import { ensureGuest } from "@/lib/auth-client";
import type { CommentView } from "@/lib/comments";
import { clock, count, randomHandle, timeAgo } from "@/lib/format";
import type { Target } from "@/lib/spotify/links";
import type { Viewer } from "@/lib/session";
import { usePlayer } from "./Listening";

const PAGE = 20;
const MAX = 500;

type Props = { target: Target; initial: CommentView[]; total: number; viewer: Viewer | null; pinned: CommentView | null };

export function Comments({ target, initial, total: initialTotal, viewer, pinned }: Props) {
  const [sort, setSort] = useState<"top" | "new">("top");
  const [items, setItems] = useState(initial);
  const [more, setMore] = useState(initial.length === PAGE);
  const [total, setTotal] = useState(initialTotal);
  const [pending, start] = useTransition();

  const merge = (prev: CommentView[], next: CommentView[]) => [...prev, ...next.filter((n) => !prev.some((p) => p.id === n.id))];

  function switchSort(next: "top" | "new") {
    if (next === sort) return;
    setSort(next);
    start(async () => {
      const page = await loadComments(target, next, 0);
      setItems(page);
      setMore(page.length === PAGE);
    });
  }

  function loadMore() {
    start(async () => {
      const page = await loadComments(target, sort, items.length);
      setItems((prev) => merge(prev, page));
      setMore(page.length === PAGE);
    });
  }

  const update = (id: string, patch: Partial<CommentView>) => setItems((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const remove = (id: string) => {
    setItems((prev) => prev.filter((c) => c.id !== id));
    setTotal((t) => t - 1);
  };

  return (
    <section className="comments" aria-label="Comments">
      {pinned && (
        <div className="pinned">
          <p className="pinned-label">Shared with you</p>
          <Comment c={pinned} viewer={viewer} onChange={() => {}} onRemove={() => {}} />
        </div>
      )}
      <div className="comments-bar">
        <h2>{count(total, "comment")}</h2>
        <div className="tabs" role="tablist" aria-label="Sort comments">
          {(["top", "new"] as const).map((s) => (
            <button key={s} role="tab" aria-selected={sort === s} onClick={() => switchSort(s)}>
              {s === "top" ? "Top" : "Newest"}
            </button>
          ))}
        </div>
      </div>

      <Composer
        target={target}
        viewer={viewer}
        onPosted={(c) => {
          setItems((prev) => [c, ...prev]);
          setTotal((t) => t + 1);
        }}
      />

      {items.length === 0 && !pending ? (
        <p className="empty">No comments yet. Say what this one does to you.</p>
      ) : (
        <ol className="comment-list" aria-busy={pending}>
          {items.map((c) => (
            <li key={c.id}>
              <Comment c={c} viewer={viewer} onChange={(patch) => update(c.id, patch)} onRemove={() => remove(c.id)} />
            </li>
          ))}
        </ol>
      )}
      {more && (
        <button className="button quiet" onClick={loadMore} disabled={pending}>
          {pending ? "Loading…" : "Load more"}
        </button>
      )}
    </section>
  );
}

function Composer({ target, viewer, onPosted }: { target: Target; viewer: Viewer | null; onPosted: (c: CommentView) => void }) {
  const router = useRouter();
  const player = usePlayer();
  const [body, setBody] = useState("");
  // No account needed: a guest picks a handle right here, the first time they post.
  const [handle, setHandle] = useState(viewer?.handle ?? null);
  const [draftHandle, setDraftHandle] = useState(randomHandle);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  // The moment you started typing, if the song was playing then.
  const [stamp, setStamp] = useState<number | null>(null);
  const canStamp = target.type === "track" && !!player?.started;

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          if (!handle) {
            await ensureGuest();
            const h = await setHandleAction(draftHandle);
            if (!h.ok) return setError(h.error);
            setHandle(draftHandle.trim().replace(/^@/, "").toLowerCase());
          }
          const r = await postAction(target, body, stamp);
          if (!r.ok) return setError(r.error);
          onPosted(r.comment);
          player?.addMoment(r.comment);
          if (r.alsoFelt) player?.say(`${count(r.alsoFelt, "person", "people")} felt this at ${clock(r.comment.atMs!)} too`);
          setBody("");
          setStamp(null);
          setError(null);
          if (!viewer) router.refresh();
        });
      }}
    >
      {!handle && (
        <div className="handle-row">
          <label htmlFor="handle">Comment as @</label>
          <input id="handle" value={draftHandle} onChange={(e) => setDraftHandle(e.target.value)} maxLength={21} autoComplete="off" />
        </div>
      )}
      <label htmlFor="body" className="visually-hidden">
        Add a comment
      </label>
      <textarea
        id="body"
        value={body}
        maxLength={MAX}
        rows={2}
        placeholder={handle ? `Add a comment as @${handle}` : "What does this song do to you?"}
        onChange={(e) => {
          if (!body && canStamp && stamp === null) setStamp(player!.position);
          setBody(e.target.value);
        }}
      />
      <div className="composer-foot">
        {canStamp &&
          (stamp !== null ? (
            <button type="button" className="stamp" onClick={() => setStamp(null)} aria-label={`Remove timestamp ${clock(stamp)}`}>
              at {clock(stamp)} ×
            </button>
          ) : (
            <button type="button" className="link" onClick={() => setStamp(player!.position)}>
              Pin to {clock(player!.position)}
            </button>
          ))}
        <span className={body.length > MAX - 50 ? "counter near" : "counter"}>{body.trim() ? `${MAX - body.length} left` : ""}</span>
        <button className="button" disabled={pending || !body.trim()}>
          {pending ? "Posting…" : "Post"}
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

function Comment({ c, viewer, onChange, onRemove }: { c: CommentView; viewer: Viewer | null; onChange: (p: Partial<CommentView>) => void; onRemove: () => void }) {
  const player = usePlayer();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const canDelete = viewer && (viewer.id === c.userId || viewer.isAdmin);

  async function like() {
    if (!viewer) await ensureGuest();
    const optimistic = { likedByViewer: !c.likedByViewer, likeCount: c.likeCount + (c.likedByViewer ? -1 : 1) };
    onChange(optimistic);
    const r = await likeAction(c.id);
    onChange(r ? { likedByViewer: r.liked, likeCount: r.likeCount } : { likedByViewer: c.likedByViewer, likeCount: c.likeCount });
    if (!viewer) router.refresh();
  }

  async function share() {
    const url = `${location.origin}/c/${c.id}`;
    if (navigator.share) {
      await navigator.share({ url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function del() {
    if (!confirm("Delete this comment? This can't be undone.")) return;
    if (await deleteAction(c.id)) onRemove();
  }

  return (
    <article className="comment" id={`c-${c.id}`}>
      {c.image ? <img className="avatar" src={c.image} alt="" width={36} height={36} referrerPolicy="no-referrer" /> : <span className="avatar" aria-hidden />}
      <div className="comment-main">
        <p className="comment-meta">
          <span className="handle">@{c.handle ?? "listener"}</span>
          {c.atMs != null && (
            <button className="stamp" onClick={() => player?.seek(c.atMs!)} aria-label={`Play from ${clock(c.atMs)}`}>
              {clock(c.atMs)}
            </button>
          )}
          <time dateTime={new Date(c.createdAt).toISOString()}>{timeAgo(c.createdAt)}</time>
        </p>
        <p className="comment-body">{c.body}</p>
        <div className="comment-actions">
          <button className="link" onClick={share}>
            {copied ? "Link copied" : "Share"}
          </button>
          {canDelete && (
            <button className="link" onClick={del}>
              Delete
            </button>
          )}
        </div>
      </div>
      <button className="like" aria-pressed={c.likedByViewer} aria-label={c.likedByViewer ? "Unlike" : "Like"} onClick={like}>
        <Heart filled={c.likedByViewer} />
        <span>{c.likeCount.toLocaleString("en-US")}</span>
      </button>
    </article>
  );
}

export function Heart({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
      <path
        d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1Z"
        fill={filled ? "var(--glow)" : "none"}
        stroke={filled ? "var(--glow)" : "currentColor"}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
