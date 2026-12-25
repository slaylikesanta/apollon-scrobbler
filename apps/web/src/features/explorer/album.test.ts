import { expect, test } from "vite-plus/test";
import type { AlbumSheet } from "../../edge/album-sheet.ts";
import { statementText } from "../../ui/kit/statement.ts";
import { songKey } from "../../edge/track-sheet.ts";
import { albumFacts, albumInfo, albumProgress } from "./album.ts";

const sheet = (titles: string[]): AlbumSheet => ({
  type: "album",
  releaseDate: "1998-01-16",
  label: "Parlophone",
  genres: ["Electro"],
  upc: null,
  duration: 2618,
  tracks: titles.map((title) => ({ title, duration: 200 })),
});
const plain = (s: string | null) => statementText(s ?? "").replace(/[\u202f\u00a0]/g, " ");

test("guests, remasters, case and accents make the same song; other versions do not", () => {
  expect(songKey("Bad Blood (feat. Kendrick Lamar)")).toBe(songKey("bad blood"));
  expect(songKey("Help! - Remastered 2009")).toBe(songKey("Help!"));
  expect(songKey("Help! (Remastered)")).toBe(songKey("Help!"));
  expect(songKey("Don’t Blame Me")).toBe(songKey("Don't Blame Me"));
  expect(songKey("Style (Taylor's Version)")).not.toBe(songKey("Style"));
  expect(songKey("Style (Live)")).not.toBe(songKey("Style"));
  expect(songKey("???")).not.toBe(songKey("!!!"));
});

test("the progress names the tracks never heard, in the album's order", () => {
  const info = albumInfo(sheet(["La femme d'argent", "Sexy Boy", "All I Need"]), [
    "SEXY BOY",
    "Venus",
  ]);
  expect(info.heardCount).toBe(1);
  expect(info.unheard.map((t) => t.title)).toEqual(["La femme d'argent", "All I Need"]);
  expect(plain(albumProgress(info))).toBe("1 titre écouté sur 3.");
  expect(plain(albumProgress(albumInfo(sheet(["A", "B", "C"]), ["A", "B"])))).toBe(
    "2 titres écoutés sur 3.",
  );
  expect(plain(albumProgress(albumInfo(sheet(["A", "B"]), ["A", "B"])))).toBe(
    "Les 2 titres écoutés.",
  );
  expect(albumProgress(albumInfo(sheet(["A"]), []))).toBeNull();
});

test("the facts leave out what is not known", () => {
  const info = albumInfo(sheet(["A", "B"]), []);
  expect(plain(albumFacts(info))).toBe(
    "Album · 16 janv. 1998 · Electro · Parlophone · 2 titres · 44 min",
  );
  expect(
    plain(albumFacts({ ...info, type: "ep", releaseDate: null, label: null, duration: 0 })),
  ).toBe("EP · Electro · 2 titres");
});
