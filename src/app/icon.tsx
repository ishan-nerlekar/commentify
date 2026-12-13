import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** The deck's display in miniature: a dot-matrix "c" glowing on black. */
export default async function Icon() {
  const dot = await readFile(join(process.cwd(), "assets/fonts/doto-latin-900-normal.woff"));
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: "#121110", color: "#ff5a1f", fontSize: 520, fontFamily: "Doto", fontWeight: 900, lineHeight: 1, paddingBottom: 40 }}>
        c
      </div>
    ),
    { ...size, fonts: [{ name: "Doto", data: dot, weight: 900, style: "normal" }] },
  );
}
