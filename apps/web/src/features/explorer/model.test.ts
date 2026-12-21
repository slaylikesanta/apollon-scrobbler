import { describe, expect, test } from "vite-plus/test";
import { explorerStep, isPeriod, parseExplorerSearch } from "./model.ts";

describe("explorer state", () => {
  test("reads only known periods, and an album only under an artist", () => {
    expect(parseExplorerSearch({ periode: "year", album: "Moon Safari" })).toEqual({
      periode: undefined,
      artiste: undefined,
      album: undefined,
    });
    expect(
      parseExplorerSearch({ periode: "all_time", artiste: "Air", album: "Moon Safari" }),
    ).toEqual({ periode: "all_time", artiste: "Air", album: "Moon Safari" });
    expect(isPeriod("this_week")).toBe(true);
    expect(isPeriod("quarter")).toBe(false);
  });

  test("a new period keeps the selection; a new artist drops the album", () => {
    const here = { periode: "this_year" as const, artiste: "Air", album: "Moon Safari" };
    expect(explorerStep(here, { periode: "all_time" })).toEqual({ ...here, periode: "all_time" });
    expect(explorerStep(here, { artiste: "Moby" })).toEqual({
      periode: "this_year",
      artiste: "Moby",
      album: undefined,
    });
    expect(explorerStep(here, { album: null })).toEqual({ ...here, album: undefined });
    expect(explorerStep(here, { artiste: null })).toEqual({
      periode: "this_year",
      artiste: undefined,
      album: undefined,
    });
  });

  test("the default period stays out of the URL", () => {
    expect(explorerStep({}, { periode: "this_month" }).periode).toBeUndefined();
  });
});
