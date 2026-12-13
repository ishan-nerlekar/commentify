import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** An italic Bodoni "c" on the ink, the wordmark's first letter. */
export default async function Icon() {
  const italic = await readFile(join(process.cwd(), "assets/fonts/bodoni-moda-latin-400-italic.woff"));
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: "#15121a", color: "#efe9e0", fontSize: 470, fontStyle: "italic", fontFamily: "Bodoni Moda", lineHeight: 1, paddingBottom: 70 }}>
        c
      </div>
    ),
    { ...size, fonts: [{ name: "Bodoni Moda", data: italic, weight: 400, style: "italic" }] },
  );
}
