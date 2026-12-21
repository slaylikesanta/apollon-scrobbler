import { describe, expect, test } from "vite-plus/test";
import { isPeriod, parseExplorerSearch } from "./model.ts";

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
    expect(isPeriod("this_week")).toBe(true);
    expect(isPeriod("quarter")).toBe(false);
  });
});
