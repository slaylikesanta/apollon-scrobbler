import { describe, expect, test } from "vite-plus/test";
import {
  explorerPath,
  homePath,
  isYearListSlug,
  legacyPath,
  pageArtist,
  retrospectivePath,
  searchPath,
  yearListPath,
} from "./paths.ts";

describe("paths", () => {
  test("the default period stays out of the address", () => {
    expect(homePath("this_month")).toBe("/");
    expect(homePath("all_time")).toBe("/?periode=all_time");
  });

  test("an album or a track only goes with its artist", () => {
    expect(explorerPath({ album: "Moon Safari" })).toBe("/explorer");
    expect(explorerPath({ periode: "this_year", artiste: "Air", album: "Moon Safari" })).toBe(
      "/explorer?periode=this_year&artiste=Air&album=Moon%20Safari",
    );
  });

  test("a ranking other than the artists' is named, until an artist is chosen", () => {
    expect(explorerPath({ vue: "artistes" })).toBe("/explorer");
    expect(explorerPath({ periode: "this_year", vue: "titres" })).toBe(
      "/explorer?periode=this_year&vue=titres",
    );
    expect(explorerPath({ vue: "albums", artiste: "Air" })).toBe("/explorer?artiste=Air");
  });

  test("year and query", () => {
    expect(retrospectivePath(2025)).toBe("/retrospective?annee=2025");
    expect(retrospectivePath()).toBe("/retrospective");
    expect(yearListPath(2018, "nouveaux-artistes")).toBe("/retrospective/2018/nouveaux-artistes");
    expect(isYearListSlug("titres")).toBe(true);
    expect(isYearListSlug("toString")).toBe(false);
    expect(searchPath("jul")).toBe("/recherche?q=jul");
  });

  test("old profile addresses land on the new screens", () => {
    const none = new URLSearchParams();
    expect(legacyPath("dereje", none)).toBe("/");
    expect(legacyPath("dereje/retrospective", new URLSearchParams("annee=2025"))).toBe(
      "/retrospective?annee=2025",
    );
    expect(legacyPath("dereje/obsessions", none)).toBe("/favoris");
    expect(legacyPath("dereje/artistes/Air", none)).toBe("/explorer?periode=all_time&artiste=Air");
    expect(legacyPath("dereje/titres/Air/La%20femme", none)).toBe(
      "/explorer?periode=all_time&artiste=Air&titre=La%20femme",
    );
  });
});

describe("joint credits", () => {
  test("an explorer link to a joint credit goes to its first artist", () => {
    expect(explorerPath({ periode: "all_time", artiste: "Taylor Swift, Hayley Williams" })).toBe(
      "/explorer?periode=all_time&artiste=Taylor%20Swift",
    );
    expect(explorerPath({ periode: "all_time", artiste: "Florence + The Machine" })).toBe(
      "/explorer?periode=all_time&artiste=Florence%20%2B%20The%20Machine",
    );
    expect(pageArtist("Simon & Garfunkel")).toBe("Simon & Garfunkel");
  });
});
