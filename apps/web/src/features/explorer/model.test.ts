import { describe, expect, test } from "vite-plus/test";
import { statementText } from "../../ui/kit/statement.ts";
import {
  albumGroups,
  artistStatement,
  daySeries,
  explorerPeriodOptions,
  isoDay,
  isPeriod,
  monthSeries,
  monthTicks,
  parseExplorerSearch,
  trackStatement,
} from "./model.ts";

describe("explorer state", () => {
  test("reads only known periods, and an album or track only under an artist", () => {
    expect(
      parseExplorerSearch({ period: "year", album: "Moon Safari", track: "Talisman" }),
    ).toEqual({
      periode: undefined,
      artiste: undefined,
      album: undefined,
      titre: undefined,
    });
    expect(
      parseExplorerSearch({
        period: "all_time",
        artist: "Air",
        album: "Moon Safari",
        track: "Talisman",
      }),
    ).toEqual({ periode: "all_time", artiste: "Air", album: "Moon Safari", titre: "Talisman" });
    expect(parseExplorerSearch({ view: "albums" }).vue).toBe("albums");
    expect(parseExplorerSearch({ view: "toString" }).vue).toBeUndefined();
    expect(parseExplorerSearch({ view: "albums", artist: "Air" }).vue).toBeUndefined();
    expect(isPeriod("this_week")).toBe(true);
    expect(isPeriod("quarter")).toBe(false);
  });

  test("a year listened is a period of the explorer", () => {
    expect(parseExplorerSearch({ period: "2025" }).periode).toBe("2025");
    expect(parseExplorerSearch({ period: "1999" }).periode).toBeUndefined();
    // Newest first after the four periods, without the current year ("Cette année" is it).
    expect(
      explorerPeriodOptions([2026, 2025, 2019], 2026, "this_month").map((o) => o.value),
    ).toEqual(["this_week", "this_month", "this_year", "all_time", "2025", "2019"]);
    // A year from the address is listed even with no listen.
    expect(
      explorerPeriodOptions([2025], 2026, "2021")
        .map((o) => o.value)
        .slice(4),
    ).toEqual(["2025", "2021"]);
    expect(statementText(artistStatement({ listenCount: 3, trackCount: 2 }, "2025"))).toContain(
      "2025",
    );
  });
});

test("a short period day by day: every day from the first to the last, in local days", () => {
  expect(isoDay(Date.parse("2026-11-30T23:30:00Z") / 1000, 60)).toBe("2026-12-01");
  expect(
    daySeries([{ period: "2026-12-02", listenCount: 4 }], "2026-12-01", "2026-12-04").map((d) => [
      d.period,
      d.listenCount,
    ]),
  ).toEqual([
    ["2026-12-01", 0],
    ["2026-12-02", 4],
    ["2026-12-03", 0],
    ["2026-12-04", 0],
  ]);
});

describe("an artist's releases", () => {
  const release = (album: string, trackCount: number, artist = "Air") => ({
    artist,
    album,
    trackCount,
  });
  const names = (albums: ReturnType<typeof release>[], types: Parameters<typeof albumGroups>[2]) =>
    albumGroups(albums, "Air", types).map((g) => [g.kind, g.items.map((i) => i.album)]);

  test("the catalogue's type decides, whatever was heard; an edition is its album", () => {
    expect(
      names(
        [
          release("Moon Safari", 1),
          release("Premiers Symptômes", 5),
          release("Talkie (Deluxe)", 2),
        ],
        { "moon safari": "album", "premiers symptomes": "ep", talkie: "album" },
      ),
    ).toEqual([
      ["albums", ["Moon Safari", "Talkie (Deluxe)"]],
      ["singles", ["Premiers Symptômes"]],
    ]);
  });

  test("unknown: four tracks make an album; empty groups dropped", () => {
    expect(names([release("A", 12), release("S", 1), release("B", 4)], {})).toEqual([
      ["albums", ["A", "B"]],
      ["singles", ["S"]],
    ]);
  });

  test("an album made with another artist is one; a single of the same name says nothing of theirs", () => {
    expect(names([release("Duo", 1, "Beck")], { duo: "album" })).toEqual([["albums", ["Duo"]]]);
    expect(names([release("Duo", 9, "Beck")], { duo: "single" })).toEqual([["albums", ["Duo"]]]);
    expect(names([release("Duo", 9)], { duo: "single" })).toEqual([["singles", ["Duo"]]]);
  });
});

test("an artist's sentence: listens in the period, the tracks behind them", () => {
  const text = statementText(artistStatement({ listenCount: 392, trackCount: 37 }, "this_year"));
  expect(text.replace(/[\u202f\u00a0]/g, " ")).toBe("392 écoutes cette année, sur 37 titres.");
  expect(statementText(artistStatement({ listenCount: 1, trackCount: 1 }, "all_time"))).toBe(
    "1 écoute depuis toujours, sur 1 titre.",
  );
});

test("a track's sentence: listens in the period, the best month when there is one", () => {
  expect(
    statementText(trackStatement(17, "this_year", { month: "déc. 2026", listenCount: 9 })).replace(
      /[\u202f\u00a0]/g,
      " ",
    ),
  ).toBe("17 écoutes cette année. Meilleur mois : déc. 2026, avec 9 écoutes.");
  expect(statementText(trackStatement(1, "all_time", null))).toBe("1 écoute depuis toujours.");
});

test("a chart's months run from the first to the last, the silent ones at zero", () => {
  expect(
    monthSeries([
      { period: "2024-11", listenCount: 4 },
      { period: "2025-02", listenCount: 1 },
    ]),
  ).toEqual([
    { period: "2024-11", listenCount: 4 },
    { period: "2024-12", listenCount: 0 },
    { period: "2025-01", listenCount: 0 },
    { period: "2025-02", listenCount: 1 },
  ]);
  expect(monthSeries([])).toEqual([]);
});

test("a chart names its first and last months, and the years that have room between", () => {
  const periods = monthSeries([
    { period: "2024-11", listenCount: 1 },
    { period: "2026-12", listenCount: 1 },
  ]).map((x) => x.period);
  const ticks = monthTicks(periods);
  expect(ticks[0]).toBe("month");
  expect(ticks.at(-1)).toBe("month");
  // January 2025 is too close to the first label; January 2026 has room.
  expect(ticks[periods.indexOf("2025-01")]).toBeNull();
  expect(ticks[periods.indexOf("2026-01")]).toBe("year");
  expect(ticks.filter(Boolean)).toHaveLength(3);
});
