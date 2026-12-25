import { expect, test } from "vite-plus/test";
import type { ArtistSheet } from "../../edge/artist-sheet.ts";
import { artistFacts, artistRows, creditRows, storyFor, trackFacts } from "./about.ts";

const person: ArtistSheet = {
  deezerId: 1,
  kind: "person",
  country: { fr: "France", en: "France" },
  from: { fr: "Melun", en: "Melun" },
  begin: "1994-01-30",
  end: "2025-05-17",
  genres: [{ fr: "hip-hop", en: "hip-hop music" }],
  members: [],
  story: null,
};

test("a person: country, genres, birth and death", () => {
  expect(artistFacts(person)).toBe("France · hip-hop");
  expect(artistRows(person).map((r) => [r.label, r.value])).toEqual([
    ["Naissance", "30 janv. 1994, Melun"],
    ["Mort", "17 mai 2025"],
  ]);
});

test("a group: start, present and former members; what is not known is left out", () => {
  const group: ArtistSheet = {
    ...person,
    kind: "group",
    country: null,
    from: null,
    begin: "1995",
    end: null,
    members: [
      { name: "Nicolas", present: true },
      { name: "Alex", present: false },
    ],
  };
  expect(artistFacts(group)).toBe("hip-hop");
  expect(artistRows(group).map((r) => [r.label, r.value])).toEqual([
    ["Formation", "1995"],
    ["Membres", "Nicolas"],
    ["Anciens membres", "Alex"],
  ]);
  // Members that came later, from another source.
  const later = artistRows({ ...group, members: [] }, [{ name: "JB", present: true }]);
  expect(later.at(-1)).toEqual({ label: "Membres", value: "JB" });
});

test("a track's line and credits", () => {
  const t = { duration: 200, releaseDate: "2022-10-21", album: "Midnights", isrc: null };
  expect(trackFacts(t, null)).toBe("3:20 · 21 oct. 2022 · Midnights");
  expect(trackFacts(t, "Hits")).toBe("3:20 · 21 oct. 2022 · Hits");
  const source = { name: "Genius", url: "https://genius.com/x" };
  const samples = [{ title: "Machine Gun", artist: "Portishead" }];
  expect(creditRows({ writers: ["A", "B"], producers: [], mixers: [], samples, source })).toEqual([
    { label: "Écriture", value: "A, B" },
    { label: "Samples", value: "Machine Gun (Portishead)" },
  ]);
});

test("the story in the page's language, else the other", () => {
  const en = { text: "A duo.", url: "https://en.wikipedia.org/wiki/Air" };
  const fr = { text: "Un duo.", url: "https://fr.wikipedia.org/wiki/Air" };
  expect(storyFor({ en, fr })?.lang).toBe("fr");
  expect(storyFor({ en })).toEqual({ ...en, lang: "en" });
  expect(storyFor(null)).toBeNull();
});
