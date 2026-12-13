import { describe, expect, it } from "vitest";
import { defaultPalette, paletteFromPixels } from "@/lib/palette";

const px = (...colors: [number, number, number][]) => Uint8Array.from(colors.flat());

describe("paletteFromPixels", () => {
  it("builds the page around the most vivid colour", () => {
    const p = paletteFromPixels(px([20, 20, 20], [230, 60, 40], [200, 200, 200]));
    expect(p.glow).toMatch(/^#[0-9a-f]{6}$/);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(p.glow.slice(i, i + 2), 16));
    expect(r).toBeGreaterThan(g); // red cover, red glow
    expect(r).toBeGreaterThan(b);
    const bg = parseInt(p.bg.slice(1, 3), 16);
    expect(bg).toBeLessThan(50); // stays dark
  });
  it("falls back to the default for greyscale covers", () => {
    expect(paletteFromPixels(px([0, 0, 0], [128, 128, 128], [250, 250, 250]))).toEqual(defaultPalette);
  });
});
