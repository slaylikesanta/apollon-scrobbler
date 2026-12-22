import { describe, expect, test } from "vite-plus/test";
import { albumGroups, isPeriod, parseExplorerSearch } from "./model.ts";

describe("explorer state", () => {
  test("reads only known periods, and an album or track only under an artist", () => {
    expect(
      parseExplorerSearch({ periode: "year", album: "Moon Safari", titre: "Talisman" }),
    ).toEqual({
      periode: undefined,
      artiste: undefined,
      album: undefined,
      titre: undefined,
    });
    expect(
      parseExplorerSearch({
        periode: "all_time",
        artiste: "Air",
        album: "Moon Safari",
        titre: "Talisman",
      }),
    ).toEqual({ periode: "all_time", artiste: "Air", album: "Moon Safari", titre: "Talisman" });
    expect(parseExplorerSearch({ vue: "albums" }).vue).toBe("albums");
    expect(parseExplorerSearch({ vue: "toString" }).vue).toBeUndefined();
    expect(parseExplorerSearch({ vue: "albums", artiste: "Air" }).vue).toBeUndefined();
    expect(isPeriod("this_week")).toBe(true);
    expect(isPeriod("quarter")).toBe(false);
  });
});

test("an artist's releases: albums first, then singles and EPs; empty groups dropped", () => {
  const groups = albumGroups([
    { album: "A", trackCount: 12 },
    { album: "S", trackCount: 1 },
    { album: "B", trackCount: 4 },
  ]);
  expect(groups.map((g) => [g.kind, g.items.map((i) => i.album)])).toEqual([
    ["albums", ["A", "B"]],
    ["singles", ["S"]],
  ]);
  expect(albumGroups([{ album: "S", trackCount: 2 }]).map((g) => g.kind)).toEqual(["singles"]);
});
