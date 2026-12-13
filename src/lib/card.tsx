import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { CommentView } from "./comments";
import { clock } from "./format";
import { defaultPalette, type Palette } from "./palette";
import type { Item } from "./spotify/oembed";

export const cardSize = { width: 1200, height: 630 };

const font = (f: string) => readFile(join(process.cwd(), "assets/fonts", f));
const fonts = Promise.all([
  font("bodoni-moda-latin-400-normal.woff"),
  font("bodoni-moda-latin-400-italic.woff"),
  font("host-grotesk-latin-400-normal.woff"),
  font("host-grotesk-latin-600-normal.woff"),
]);
const SERIF = "Bodoni Moda";
const SANS = "Host Grotesk";

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** The share card: cover on the left, the comment set large, lit in the cover's colours. */
export async function renderCard(item: Item | null, comment: CommentView | null, p: Palette = defaultPalette) {
  const [serif, serifItalic, sans, sansBold] = await fonts;
  const text = comment ? clip(comment.body, 120) : `What people are saying about ${item?.title ?? "this"}`;
  const size = text.length < 40 ? 96 : text.length < 90 ? 68 : 52;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", backgroundColor: p.bg, backgroundImage: `radial-gradient(circle at 0% 0%, ${p.glow}55, transparent 60%)`, color: "#f4f2f7", padding: 56, fontFamily: SANS }}>
        {item?.thumbnail ? (
          <img src={item.thumbnail} width={518} height={518} style={{ borderRadius: 6, marginRight: 56 }} alt="" />
        ) : (
          <div style={{ width: 518, height: 518, background: p.surface, borderRadius: 6, marginRight: 56 }} />
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontFamily: SERIF, fontStyle: "italic", fontSize: size, fontWeight: 400, lineHeight: 1.04 }}>{comment ? `“${text}”` : text}</div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 30 }}>
            {comment && (
              <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}>
                <span style={{ fontWeight: 600 }}>
                  @{comment.handle ?? "listener"}
                  {comment.atMs != null ? ` at ${clock(comment.atMs)}` : ""}
                </span>
                <span style={{ marginLeft: 18, background: p.glow, color: p.bg, borderRadius: 999, padding: "4px 18px", fontWeight: 600 }}>
                  {comment.likeCount.toLocaleString("en-US")} {comment.likeCount === 1 ? "like" : "likes"}
                </span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", opacity: 0.85 }}>
              <span>{clip(item?.title ?? "", 28)}</span>
              <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 38 }}>Cuenote</span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...cardSize,
      fonts: [
        { name: SERIF, data: serif, weight: 400, style: "normal" },
        { name: SERIF, data: serifItalic, weight: 400, style: "italic" },
        { name: SANS, data: sans, weight: 400, style: "normal" },
        { name: SANS, data: sansBold, weight: 600, style: "normal" },
      ],
    },
  );
}

/** "@handle's 4 songs" (or a taste-match invite): four covers, each with its hottest moment. */
export async function renderPicksCard(
  headline: string,
  songs: { title: string; thumbnail: string | null; moment: string | null }[],
  p: Palette = defaultPalette,
) {
  const [serif, serifItalic, sans, sansBold] = await fonts;
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: 56, backgroundColor: p.bg, backgroundImage: `radial-gradient(circle at 0% 0%, ${p.glow}55, transparent 60%)`, color: "#f4f2f7", fontFamily: SANS }}>
        <div style={{ display: "flex", fontFamily: SERIF, fontSize: 64, fontWeight: 400, lineHeight: 1 }}>{clip(headline, 40)}</div>
        <div style={{ display: "flex", marginTop: 40, flex: 1 }}>
          {songs.slice(0, 4).map((s, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", width: 250, marginRight: 26 }}>
              {s.thumbnail ? (
                <img src={s.thumbnail} width={250} height={250} style={{ borderRadius: 6 }} alt="" />
              ) : (
                <div style={{ width: 250, height: 250, background: p.surface, borderRadius: 6 }} />
              )}
              <div style={{ display: "flex", marginTop: 14, fontSize: 30, fontWeight: 600 }}>{clip(s.title, 17)}</div>
              {s.moment && <div style={{ display: "flex", marginTop: 4, fontSize: 24, color: p.glow }}>{clip(s.moment, 22)}</div>}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", fontFamily: SERIF, fontStyle: "italic", fontSize: 36, opacity: 0.9 }}>Cuenote</div>
      </div>
    ),
    {
      ...cardSize,
      fonts: [
        { name: SERIF, data: serif, weight: 400, style: "normal" },
        { name: SERIF, data: serifItalic, weight: 400, style: "italic" },
        { name: SANS, data: sans, weight: 400, style: "normal" },
        { name: SANS, data: sansBold, weight: 600, style: "normal" },
      ],
    },
  );
}

export const storySize = { width: 1080, height: 1920 };

/** The 9:16 story: your 4 songs, each with the second that gets you set huge. */
export async function renderStoryCard(
  handle: string,
  songs: { title: string; thumbnail: string | null; second: string | null }[],
  p: Palette = defaultPalette,
) {
  const [serif, serifItalic, sans, sansBold] = await fonts;
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "110px 80px 90px", backgroundColor: p.bg, backgroundImage: `radial-gradient(circle at 20% 0%, ${p.glow}66, transparent 55%)`, color: "#f4f2f7", fontFamily: SANS }}>
        <div style={{ display: "flex", fontSize: 54, opacity: 0.8 }}>@{clip(handle, 24)}&apos;s 4 songs</div>
        <div style={{ display: "flex", fontFamily: SERIF, fontStyle: "italic", fontSize: 76, fontWeight: 400, lineHeight: 1, marginTop: 12 }}>and the second that gets me</div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
          {songs.slice(0, 4).map((s, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", marginTop: i ? 44 : 0 }}>
              {s.thumbnail ? (
                <img src={s.thumbnail} width={250} height={250} style={{ borderRadius: 8 }} alt="" />
              ) : (
                <div style={{ width: 250, height: 250, background: p.surface, borderRadius: 8 }} />
              )}
              <div style={{ display: "flex", flexDirection: "column", marginLeft: 44, flex: 1 }}>
                <div style={{ display: "flex", fontFamily: SERIF, fontSize: 150, fontWeight: 400, lineHeight: 0.9, letterSpacing: -6, color: s.second ? p.glow : "#f4f2f760" }}>{s.second ?? "?:??"}</div>
                <div style={{ display: "flex", fontSize: 44, marginTop: 10 }}>{clip(s.title, 26)}</div>
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 40 }}>
          <span style={{ opacity: 0.85 }}>Find your audio twin</span>
          <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 60 }}>Cuenote</span>
        </div>
      </div>
    ),
    {
      ...storySize,
      fonts: [
        { name: SERIF, data: serif, weight: 400, style: "normal" },
        { name: SERIF, data: serifItalic, weight: 400, style: "italic" },
        { name: SANS, data: sans, weight: 400, style: "normal" },
        { name: SANS, data: sansBold, weight: 600, style: "normal" },
      ],
    },
  );
}
