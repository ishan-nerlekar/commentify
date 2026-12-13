import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default async function Icon() {
  const bold = await readFile(join(process.cwd(), "assets/fonts/archivo-narrow-latin-700-normal.woff"));
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", background: "#13121e" }}>
        <div style={{ display: "flex", width: 330, height: 330, borderRadius: 999, background: "#8f86f5", alignItems: "center", justifyContent: "center", color: "#13121e", fontSize: 150, fontWeight: 700, fontFamily: "Archivo Narrow" }}>
          H
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Archivo Narrow", data: bold, weight: 700, style: "normal" }] },
  );
}
