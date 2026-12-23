import { describe, expect, test } from "vite-plus/test";
import { statementText } from "../../ui/kit/statement.ts";
import {
  albumGroups,
  artistStatement,
  isPeriod,
  parseExplorerSearch,
  trackStatement,
} from "./model.ts";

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

test("an artist's sentence: listens in the period, the tracks behind them", () => {
  const text = statementText(artistStatement({ listenCount: 392, trackCount: 37 }, "this_year"));
  expect(text.replace(/[\u202f\u00a0]/g, " ")).toBe("392 écoutes cette année, sur 37 titres.");
  expect(statementText(artistStatement({ listenCount: 1, trackCount: 1 }, "all_time"))).toBe(
    "1 écoute depuis toujours, sur 1 titre.",
  );
});

test("a track's sentence: listens ever, the best month when there is one", () => {
  expect(
    statementText(trackStatement(17, { month: "déc. 2026", listenCount: 9 })).replace(
      /[\u202f\u00a0]/g,
      " ",
    ),
  ).toBe("17 écoutes en tout. Meilleur mois : déc. 2026, avec 9 écoutes.");
  expect(statementText(trackStatement(1, null))).toBe("1 écoute en tout.");
});
