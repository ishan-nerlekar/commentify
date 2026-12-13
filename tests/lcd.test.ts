import { describe, expect, it } from "vitest";
import { glitchText, lcdClock } from "@/lib/lcd";

describe("lcd", () => {
  it("prints time the way the display does", () => {
    expect(lcdClock(130_000)).toBe("02:10");
    expect(lcdClock(5_400)).toBe("00:05");
    expect(lcdClock(-1)).toBe("00:00");
  });

  it("settles one character at a time and never glitches spaces", () => {
    const text = "NOW PLAYING";
    expect(glitchText(text, 0, 10, 10_000)).toBe(text);
    const mid = glitchText(text, 0, 10, 25, () => 0); // characters 0..2 settled, the rest glitched to "A"
    expect(mid.slice(0, 3)).toBe("NOW");
    expect(mid[3]).toBe(" ");
    expect(mid.slice(4)).toBe("AAAAAAA");
  });
});
