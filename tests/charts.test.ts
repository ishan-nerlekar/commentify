import { describe, expect, it } from "vitest";
import { combine, matchHit } from "@/lib/charts";

const hit = (name: string, artists: string) => ({ id: name, name, artists, image: null });

describe("matchHit", () => {
  it("matches across soundtrack and EP suffixes", () => {
    expect(matchHit("Jailer 2 (Original Motion Picture Soundtrack)", "Anirudh Ravichander", [hit("Jailer 2", "Anirudh Ravichander, Vignesh Shivan")])?.id).toBe("Jailer 2");
    expect(matchHit("AUJLA SZN 1 - EP", "Karan Aujla", [hit("AUJLA SZN 1", "Karan Aujla")])?.id).toBe("AUJLA SZN 1");
  });

  it("needs an artist in common, except for compilations", () => {
    expect(matchHit("Area 51", "Cheema Y & Gur Sidhu", [hit("Area 51", "Someone Else"), hit("Area 51", "Gur Sidhu, Cheema Y")])?.artists).toBe("Gur Sidhu, Cheema Y");
    expect(matchHit("Dhurandhar (Original Motion Picture Soundtrack)", "Various Artists", [hit("Dhurandhar Bhimrao Ambedkar Geete", "X"), hit("Dhurandhar", "Shashwat Sachdev")])?.id).toBe("Dhurandhar");
    expect(matchHit("Dhurandhar (Original Motion Picture Soundtrack)", "Various Artists", [hit("Dhurandhar Bhimrao Ambedkar Geete", "X")])).toBeNull();
  });

  it("returns nothing when no title matches", () => {
    expect(matchHit("Scene", "Sushin Shyam", [hit("Something Else", "Sushin Shyam")])).toBeNull();
  });
});

describe("combine", () => {
  it("ranks by points across stores, merging the same title", () => {
    const e = (name: string, artistName = "A") => ({ name, artistName });
    const order = combine([
      [e("One"), e("Two"), e("Three")],
      [e("Two"), e("One (Deluxe)")],
      [e("Two - EP")],
    ]).map((x) => x.name);
    expect(order).toEqual(["Two", "One", "Three"]);
  });
});
