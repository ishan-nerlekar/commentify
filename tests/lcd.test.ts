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

import { wallMotion } from "@/components/Wall";

describe("wallMotion", () => {
  const vh = 1000, len = 2400, e = 400; // EASE = 0.4
  const at = (s: number) => wallMotion(s, len, vh);
  // The stage's speed on screen: -1 is moving up with the page, 0 is pinned still.
  const speed = (s: number) => (at(s + 1).y - at(s - 1).y) / 2 - (s < 0 || s > len ? 1 : 0);

  it("enters and leaves at scroll speed, with no jump", () => {
    expect(speed(-50)).toBeCloseTo(-1);
    expect(speed(1)).toBeCloseTo(-1, 1);
    expect(speed(len - 1)).toBeCloseTo(-1, 1);
    expect(speed(len + 50)).toBeCloseTo(-1);
    expect(Math.abs(at(-0.01).y - at(0.01).y)).toBeLessThan(0.1);
    expect(Math.abs(at(len - 0.01).y - at(len + 0.01).y)).toBeLessThan(0.1);
  });

  it("holds still while it turns, from the first cover to the last", () => {
    expect(at(e).y).toBe(0);
    expect(at(len - e).y).toBe(0);
    expect(at(e).p).toBe(0);
    expect(at(len - e).p).toBe(1);
    expect(at(len / 2).p).toBeCloseTo(0.5);
  });
});
