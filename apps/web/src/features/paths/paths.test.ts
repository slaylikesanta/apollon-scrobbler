import { describe, expect, test } from "vite-plus/test";
import {
  explorerPath,
  formerPath,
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
    expect(homePath("all_time")).toBe("/?period=all_time");
  });

  test("an album or a track only goes with its artist", () => {
    expect(explorerPath({ album: "Moon Safari" })).toBe("/explore");
    expect(explorerPath({ periode: "this_year", artiste: "Air", album: "Moon Safari" })).toBe(
      "/explore?period=this_year&artist=Air&album=Moon%20Safari",
    );
  });

  test("a ranking other than the artists' is named, until an artist is chosen", () => {
    expect(explorerPath({ vue: "artists" })).toBe("/explore");
    expect(explorerPath({ periode: "this_year", vue: "tracks" })).toBe(
      "/explore?period=this_year&view=tracks",
    );
    expect(explorerPath({ vue: "albums", artiste: "Air" })).toBe("/explore?artist=Air");
  });

  test("year and query", () => {
    expect(retrospectivePath(2025)).toBe("/retrospective?year=2025");
    expect(retrospectivePath()).toBe("/retrospective");
    expect(yearListPath(2018, "new-artists")).toBe("/retrospective/2018/new-artists");
    expect(isYearListSlug("tracks")).toBe(true);
    expect(isYearListSlug("toString")).toBe(false);
    expect(searchPath("jul")).toBe("/search?q=jul");
  });

  test("old profile addresses land on the new screens", () => {
    const none = new URLSearchParams();
    expect(legacyPath("dereje", none)).toBe("/");
    expect(legacyPath("dereje/retrospective", new URLSearchParams("annee=2025"))).toBe(
      "/retrospective?year=2025",
    );
    expect(legacyPath("dereje/obsessions", none)).toBe("/favourites");
    expect(legacyPath("dereje/artistes/Air", none)).toBe("/explore?period=all_time&artist=Air");
    expect(legacyPath("dereje/titres/Air/La%20femme", none)).toBe(
      "/explore?period=all_time&artist=Air&track=La%20femme",
    );
  });
});

describe("former French addresses", () => {
  const former = (address: string) => {
    const url = new URL(address, "http://x");
    return formerPath(url.pathname, url.searchParams);
  };
  test("sections, parameters and list names take their English names", () => {
    expect(former("/historique?avant=5")).toBe("/history?before=5");
    expect(former("/explorer?periode=this_year&vue=titres")).toBe(
      "/explore?period=this_year&view=tracks",
    );
    expect(former("/explorer?artiste=Air&titre=Talisman")).toBe(
      "/explore?artist=Air&track=Talisman",
    );
    expect(former("/retrospective/2025/nouveaux-titres")).toBe("/retrospective/2025/new-tracks");
    expect(former("/retrospective?annee=2025")).toBe("/retrospective?year=2025");
    expect(former("/reglages/cles")).toBe("/settings/cles");
    expect(former("/connexion?redirect=%2Freglages")).toBe("/login?redirect=%2Freglages");
    expect(former("/?periode=all_time")).toBe("/?period=all_time");
  });
  test("an address with nothing French in it is left alone", () => {
    expect(former("/explore?artist=Air&album=titres")).toBeNull();
    expect(former("/")).toBeNull();
    expect(former("/consent?client_id=abc&state=1")).toBeNull();
  });
});

describe("joint credits", () => {
  test("an explorer link to a joint credit goes to its first artist", () => {
    expect(explorerPath({ periode: "all_time", artiste: "Taylor Swift, Hayley Williams" })).toBe(
      "/explore?period=all_time&artist=Taylor%20Swift",
    );
    expect(explorerPath({ periode: "all_time", artiste: "Florence + The Machine" })).toBe(
      "/explore?period=all_time&artist=Florence%20%2B%20The%20Machine",
    );
    expect(pageArtist("Simon & Garfunkel")).toBe("Simon & Garfunkel");
  });
});
