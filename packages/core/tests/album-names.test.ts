import { describe, expect, test } from "vite-plus/test";
import {
  albumKey,
  editionBase,
  hasEditionMarker,
  isEdition,
  pickAlbum,
  withoutAdvisory,
  withoutStoreSuffixes,
} from "../src/index.ts";

describe("album editions", () => {
  test("content advisories are never a different album", () => {
    expect(withoutAdvisory("Midnights [Clean]")).toBe("Midnights");
    expect(withoutAdvisory("Midnights (Explicit)")).toBe("Midnights");
    expect(withoutAdvisory("Midnights - Clean Version")).toBe("Midnights");
    expect(withoutAdvisory("Clean Bandit")).toBe("Clean Bandit");
    expect(withoutStoreSuffixes("Midnights [Clean]")).toBe("Midnights");
  });

  test("release-type store suffixes are never part of the title", () => {
    for (const t of [
      "Love, Yerin - EP",
      "Love, Yerin - ep",
      "Love, Yerin (EP)",
      "Love, Yerin [EP]",
      "Love, Yerin – EP",
      "Love, Yerin - Single",
      "Love, Yerin (Single)",
      "Love, Yerin [single]",
      "Love, Yerin - EP [Explicit]",
      "Love, Yerin (Explicit) - Single",
    ])
      expect(withoutStoreSuffixes(t), t).toBe("Love, Yerin");
    expect(withoutStoreSuffixes("Lover (Deluxe) - EP")).toBe("Lover (Deluxe)");
  });

  test("EP and Single stay when they are the title or inside it", () => {
    for (const t of [
      "Single",
      "EP",
      "(Single)",
      "Single Ladies",
      "The EP Collection",
      "Singles",
      "Mini-EP",
      "Not Another Single-EP",
      "EP1",
    ]) {
      expect(withoutStoreSuffixes(t), t).toBe(t);
      expect(albumKey(t), t).toBe(t.toLowerCase());
    }
  });

  test("every edition and capitalisation of an album shares one key", () => {
    expect(editionBase("Good Riddance (Deluxe)")).toBe("Good Riddance");
    expect(editionBase("Abbey Road (Remastered 2019)")).toBe("Abbey Road");
    expect(editionBase("Positions (Deluxe Bonus Videos Edition)")).toBe("Positions");
    expect(editionBase("Midnights - Deluxe")).toBe("Midnights");
    for (const t of [
      "Midnights",
      "midnights",
      "Midnights (3am Edition) [Explicit]",
      "Midnights (The Til Dawn Edition)",
      "Midnights - Deluxe",
    ])
      expect(albumKey(t), t).toBe("midnights");
    expect(albumKey("Red (Taylor’s Version)")).toBe(albumKey("Red (Taylor's Version)"));
    // Re-recordings, live and remix albums are other albums.
    expect(albumKey("1989 (Taylor's Version)")).not.toBe(albumKey("1989"));
    expect(albumKey("1989 (Taylor's Version) [Deluxe]")).toBe(albumKey("1989 (Taylor's Version)"));
    expect(albumKey("folklore: the long pond studio sessions")).not.toBe(albumKey("folklore"));
    expect(isEdition("Taylor Swift (Deluxe Edition)")).toBe(true);
    expect(isEdition("1989 (Taylor's Version)")).toBe(false);
  });

  test("the fullest edition names the album", () => {
    // Real cases from a library.
    expect(
      pickAlbum([
        { name: "Taylor Swift", tracks: 14, listens: 41 },
        { name: "Taylor Swift (Deluxe Edition)", tracks: 5, listens: 5 },
      ]),
    ).toBe("Taylor Swift (Deluxe Edition)");
    expect(
      pickAlbum([
        { name: "Midnights", tracks: 27, listens: 1807 },
        { name: "Midnights (The Til Dawn Edition)", tracks: 2, listens: 7 },
      ]),
    ).toBe("Midnights (The Til Dawn Edition)");
    expect(
      pickAlbum([
        { name: "My Everything", tracks: 4, listens: 71 },
        { name: "My Everything (Bonus Tracks Edition)", tracks: 1, listens: 1 },
        { name: "My Everything (Tenth Anniversary Edition)", tracks: 1, listens: 5 },
      ]),
    ).toBe("My Everything (Tenth Anniversary Edition)");
    expect(
      pickAlbum([
        { name: "Temps Mort", tracks: 12, listens: 25 },
        { name: "Temps mort", tracks: 19, listens: 226 },
      ]),
    ).toBe("Temps mort");
    expect(
      pickAlbum([
        { name: "MUSIC", tracks: 30, listens: 246 },
        { name: "Music - Single", tracks: 3, listens: 8 },
      ]),
    ).toBe("MUSIC");
  });

  test("ordinary titles carry no marker (no lookup)", () => {
    for (const t of [
      "Midnights",
      "1989 (Taylor's Version)",
      "The Edition",
      "Version Française",
      "Single Ladies",
      "EP",
    ]) {
      expect(hasEditionMarker(t) && editionBase(t) === t && withoutAdvisory(t) === t, t).toBe(
        false,
      );
    }
  });
});
