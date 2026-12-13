import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { CommentView } from "./comments";
import { clock } from "./format";
import { defaultPalette, type Palette } from "./palette";
import type { Item } from "./spotify/oembed";

export const cardSize = { width: 1200, height: 630 };

const fonts = Promise.all([
  readFile(join(process.cwd(), "assets/fonts/archivo-narrow-latin-700-normal.woff")),
  readFile(join(process.cwd(), "assets/fonts/archivo-narrow-latin-400-normal.woff")),
]);

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** The share card: cover on the left, the comment set large, lit in the cover's colours. */
export async function renderCard(item: Item | null, comment: CommentView | null, p: Palette = defaultPalette) {
  const [bold, regular] = await fonts;
  const text = comment ? clip(comment.body, 120) : `What people are saying about ${item?.title ?? "this"}`;
  const size = text.length < 40 ? 96 : text.length < 90 ? 68 : 52;
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", backgroundColor: p.bg, backgroundImage: `radial-gradient(circle at 0% 0%, ${p.glow}55, transparent 60%)`, color: "#f4f2f7", padding: 56, fontFamily: "Archivo Narrow" }}>
        {item?.thumbnail ? (
          <img src={item.thumbnail} width={518} height={518} style={{ borderRadius: 6, marginRight: 56 }} alt="" />
        ) : (
          <div style={{ width: 518, height: 518, background: p.surface, borderRadius: 6, marginRight: 56 }} />
        )}
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: size, fontWeight: 700, lineHeight: 1.02 }}>{comment ? `“${text}”` : text}</div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 30 }}>
            {comment && (
              <div style={{ display: "flex", alignItems: "center", marginBottom: 14 }}>
                <span style={{ fontWeight: 700 }}>
                  @{comment.handle ?? "listener"}
                  {comment.atMs != null ? ` at ${clock(comment.atMs)}` : ""}
                </span>
                <span style={{ marginLeft: 18, background: p.glow, color: p.bg, borderRadius: 999, padding: "4px 18px", fontWeight: 700 }}>
                  {comment.likeCount.toLocaleString("en-US")} {comment.likeCount === 1 ? "like" : "likes"}
                </span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", opacity: 0.85 }}>
              <span>{clip(item?.title ?? "", 28)}</span>
              <span style={{ fontWeight: 700 }}>Commentify</span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...cardSize,
      fonts: [
        { name: "Archivo Narrow", data: bold, weight: 700, style: "normal" },
        { name: "Archivo Narrow", data: regular, weight: 400, style: "normal" },
      ],
    },
  );
}
