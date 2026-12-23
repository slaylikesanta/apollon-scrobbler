import { describe, expect, test } from "vite-plus/test";
import { isPlainTitle, outranksTrack, pickTrack, titleGuests, trackKey } from "../src/index.ts";

describe("track titles", () => {
  test("case, quote style and spacing do not make another title", () => {
    expect(trackKey("HIGH")).toBe(trackKey("High"));
    expect(trackKey("ÇA VA")).toBe(trackKey("Ça va"));
    expect(trackKey("You’re  On Your Own, Kid")).toBe(trackKey("You're on Your Own, Kid"));
  });

  test("versions, featurings, accents and punctuation do", () => {
    for (const other of ["High (Remix)", "High (feat. X)", "Hígh", "High!"])
      expect(trackKey(other), other).not.toBe(trackKey("High"));
  });

  test("the most capitals win, then the most listens", () => {
    const pick = (...v: [string, number][]) =>
      pickTrack(v.map(([name, listens]) => ({ name, listens })));
    expect(pick(["High", 50], ["HIGH", 1])).toBe("HIGH");
    expect(pick(["Les sirènes du charbon", 70], ["Les Sirènes Du Charbon", 33])).toBe(
      "Les Sirènes Du Charbon",
    );
    expect(pick(["Don’t", 2], ["Don't", 9])).toBe("Don't");
    expect(outranksTrack("HIGH", "High")).toBe(true);
    expect(outranksTrack("Don't", "Don’t")).toBe(false);
  });

  test("guests named in a title", () => {
    expect(titleGuests("Ran To Atlanta (feat. Future & Molly Santana)")).toEqual({
      title: "Ran To Atlanta",
      guests: ["Future", "Molly Santana"],
    });
    expect(titleGuests("Bad Blood [Feat. Kendrick Lamar] (Taylor's Version)")).toEqual({
      title: "Bad Blood (Taylor's Version)",
      guests: ["Kendrick Lamar"],
    });
    for (const plain of ["High", "High (Remix)", "Feature (Defeated)", "(feat. X)"])
      expect(titleGuests(plain), plain).toBeUndefined();
  });

  test("a title naming its guests is the plain one only when the listens show it", () => {
    // Ran To Atlanta, Karma (the remix is another version), Anti-Hero (feat. Bleachers).
    expect(isPlainTitle({ joint: 58, solo: 19, featured: 1 })).toBe(true);
    expect(isPlainTitle({ joint: 3, solo: 80, featured: 59 })).toBe(false);
    expect(isPlainTitle({ joint: 0, solo: 0, featured: 1 })).toBe(false);
  });
});
