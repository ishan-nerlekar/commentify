import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { CommentView } from "./comments";
import { clock } from "./format";
import type { Item } from "./spotify/oembed";

export const cardSize = { width: 1200, height: 630 };

const font = (f: string) => readFile(join(process.cwd(), "assets/fonts", f));
const fontFiles = Promise.all([
  font("inter-tight-latin-500-normal.woff"),
  font("inter-tight-latin-600-normal.woff"),
  font("inter-tight-latin-700-normal.woff"),
  font("doto-latin-900-normal.woff"),
]);
const SANS = "Inter Tight";
const DOT = "Doto";
async function fonts() {
  const [medium, semi, bold, dot] = await fontFiles;
  return [
    { name: SANS, data: medium, weight: 500 as const, style: "normal" as const },
    { name: SANS, data: semi, weight: 600 as const, style: "normal" as const },
    { name: SANS, data: bold, weight: 700 as const, style: "normal" as const },
    { name: DOT, data: dot, weight: 900 as const, style: "normal" as const },
  ];
}

// The deck's colours.
const GROUND = "#d8d4cc";
const INK = "#1a1917";
const MUTED = "#5c5850";
const LCD = "#121110";
const GLOW = "#ff5a1f";
const GLOW_SOFT = "#ffb48f";
const SHELL = "linear-gradient(180deg, #f1eee8, #e4e0d8)";

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
/** 130000 → "02:10", as the display prints it. */
const lcd = (ms: number) => clock(ms).padStart(5, "0");

const Wordmark = ({ size }: { size: number }) => <span style={{ fontFamily: DOT, fontWeight: 900, fontSize: size, color: GLOW, lineHeight: 1 }}>cuenote</span>;

/** The share card: the deck in miniature. Cover on the left, the display with the second and the note on the right. */
export async function renderCard(item: Item | null, comment: CommentView | null) {
  const text = comment ? clip(comment.body, 110) : `What people are saying about ${item?.title ?? "this"}`;
  const size = text.length < 40 ? 64 : text.length < 80 ? 50 : 40;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: GROUND, padding: 40, fontFamily: SANS }}>
        <div style={{ display: "flex", flex: 1, background: SHELL, borderRadius: 30, padding: 30, boxShadow: "0 30px 60px -30px rgba(40,34,24,.45)" }}>
          {item?.thumbnail ? (
            <img src={item.thumbnail} width={490} height={490} style={{ borderRadius: 6, marginRight: 30 }} alt="" />
          ) : (
            <div style={{ width: 490, height: 490, background: "#cbc6bc", borderRadius: 6, marginRight: 30 }} />
          )}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, background: LCD, borderRadius: 14, padding: "26px 30px", justifyContent: "space-between" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontFamily: DOT, fontWeight: 900, fontSize: 22, color: "#7a4428" }}>
              <span style={{ color: GLOW }}>{comment?.atMs != null ? "THE SECOND" : "NOW PLAYING"}</span>
              <span>{clip((item?.title ?? "").toUpperCase(), 18)}</span>
            </div>
            {comment?.atMs != null && <div style={{ display: "flex", fontFamily: DOT, fontWeight: 900, fontSize: 120, lineHeight: 0.9, color: GLOW }}>{lcd(comment.atMs)}</div>}
            <div style={{ display: "flex", fontSize: size, fontWeight: 600, lineHeight: 1.12, color: GLOW_SOFT, letterSpacing: -1 }}>{comment ? `“${text}”` : text}</div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 24, color: "#7a4428", fontWeight: 600 }}>
              <span style={{ display: "flex" }}>
                {comment && <span style={{ marginRight: 18 }}>@{comment.handle ?? "listener"}</span>}
                {comment && `${comment.likeCount.toLocaleString("en-US")} ${comment.likeCount === 1 ? "like" : "likes"}`}
              </span>
              <Wordmark size={38} />
            </div>
          </div>
        </div>
      </div>
    ),
    { ...cardSize, fonts: await fonts() },
  );
}

/** "@handle's 4 songs" (or a taste-match invite): four covers on the deck, each with its hottest moment. */
export async function renderPicksCard(headline: string, songs: { title: string; thumbnail: string | null; moment: string | null }[]) {
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "44px 56px", background: GROUND, color: INK, fontFamily: SANS }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <span style={{ fontSize: 60, fontWeight: 600, letterSpacing: -2.4, lineHeight: 1 }}>{clip(headline, 34)}</span>
          <Wordmark size={44} />
        </div>
        <div style={{ display: "flex", marginTop: 36, background: SHELL, borderRadius: 26, padding: 24, boxShadow: "0 30px 60px -30px rgba(40,34,24,.45)" }}>
          {songs.slice(0, 4).map((s, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", width: 248, marginRight: i < 3 ? 16 : 0 }}>
              {s.thumbnail ? (
                <img src={s.thumbnail} width={248} height={248} style={{ borderRadius: 6 }} alt="" />
              ) : (
                <div style={{ width: 248, height: 248, background: "#cbc6bc", borderRadius: 6 }} />
              )}
              <div style={{ display: "flex", marginTop: 12, fontSize: 26, fontWeight: 600 }}>{clip(s.title, 17)}</div>
              <div style={{ display: "flex", marginTop: 6, fontSize: 20, color: s.moment ? GLOW : MUTED, fontWeight: 500 }}>{s.moment ? clip(s.moment, 22) : "No notes yet"}</div>
            </div>
          ))}
        </div>
      </div>
    ),
    { ...cardSize, fonts: await fonts() },
  );
}

export const storySize = { width: 1080, height: 1920 };

/** The 9:16 story: your 4 songs, each with the second that gets you lit on its own display. */
export async function renderStoryCard(handle: string, songs: { title: string; thumbnail: string | null; second: string | null }[]) {
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "110px 70px 90px", background: GROUND, color: INK, fontFamily: SANS }}>
        <div style={{ display: "flex", fontSize: 46, color: MUTED, fontWeight: 500 }}>@{clip(handle, 24)}&apos;s 4 songs</div>
        <div style={{ display: "flex", fontSize: 74, fontWeight: 600, letterSpacing: -3, lineHeight: 1, marginTop: 14 }}>and the second that gets me</div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
          {songs.slice(0, 4).map((s, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", marginTop: i ? 30 : 0, background: SHELL, borderRadius: 26, padding: 22, boxShadow: "0 24px 50px -30px rgba(40,34,24,.45)" }}>
              {s.thumbnail ? (
                <img src={s.thumbnail} width={230} height={230} style={{ borderRadius: 6 }} alt="" />
              ) : (
                <div style={{ width: 230, height: 230, background: "#cbc6bc", borderRadius: 6 }} />
              )}
              <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", marginLeft: 22, flex: 1, height: 230, background: LCD, borderRadius: 14, padding: "0 30px" }}>
                <div style={{ display: "flex", fontFamily: DOT, fontWeight: 900, fontSize: 132, lineHeight: 0.9, color: s.second ? GLOW : "#4a2c1d" }}>{s.second ? s.second.padStart(5, "0") : "--:--"}</div>
                <div style={{ display: "flex", fontSize: 34, marginTop: 14, color: GLOW_SOFT, fontWeight: 600 }}>{clip(s.title, 24)}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 38, fontWeight: 600 }}>
          <span>Find your audio twin</span>
          <Wordmark size={64} />
        </div>
      </div>
    ),
    { ...storySize, fonts: await fonts() },
  );
}
