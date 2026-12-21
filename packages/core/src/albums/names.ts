/**
 * Album names that arrive in several editions of one release.
 *
 * - Content advisories ("Midnights [Clean]", "… (Explicit)") are never a different album: always removed.
 * - Release-type store suffixes ("Love, Yerin - EP", "Song - Single", "X (EP)", "X [Single]") are labels a
 *   store adds to the title, never part of it: always removed too. A title that is only the word ("Single",
 *   "EP") is kept, and so is the word anywhere else in the title ("Single Ladies", "The EP Collection").
 * - Edition suffixes ("(Deluxe)", "(Remastered 2011)", "(The Til Dawn Edition)") name one album with a longer
 *   track list: every edition of an album, and every capitalisation of its title, is one album (`albumKey`),
 *   stored under one name, the fullest edition (`pickAlbum`). "1989 (Taylor's Version)" is a re-recording, not an
 *   edition: it stays apart from "1989", and so do live, acoustic and remix albums.
 */

const ADVISORY =
  /\s*(?:[[(]\s*(?:clean|explicit)(?:\s+version)?\s*[\])]|-\s*(?:clean|explicit)(?:\s+version)?)\s*$/i;
const EDITION =
  /\s*(?:[[(][^\])]*\b(?:deluxe|edition|remaster(?:ed)?|bonus|expanded|anniversary)\b[^\])]*[\])]|-\s*(?:deluxe|remaster(?:ed)?|bonus|expanded|anniversary)\b.*)\s*$/i;
const RELEASE_TYPE = /\s*(?:[[(]\s*(?:ep|single)\s*[\])]|\s[-–—]\s*(?:ep|single))\s*$/i;
// Not "version": "1989 (Taylor's Version)" is a re-recording, a different album.

export function withoutAdvisory(album: string): string {
  return album.replace(ADVISORY, "").trim() || album;
}

/**
 * The title without the labels a store appends: content advisories and release types, in any order
 * ("X - EP [Explicit]", "X (Explicit) - Single").
 */
export function withoutStoreSuffixes(album: string): string {
  let name = album;
  for (;;) {
    const next = name.replace(ADVISORY, "").replace(RELEASE_TYPE, "").trim();
    if (!next || next === name) return next ? name : album;
    name = next;
  }
}

/** The plain album an edition belongs to, or the name itself when it has no edition suffix. */
export function editionBase(album: string): string {
  return album.replace(EDITION, "").trim() || album;
}

/** Whether the title (store suffixes aside) carries an edition suffix: "Lover (Deluxe)", not "Lover". */
export function isEdition(album: string): boolean {
  const clean = withoutStoreSuffixes(album);
  return editionBase(clean) !== clean;
}

/**
 * The key shared by every edition and spelling of one album: "Midnights", "midnights", "Midnights (3am Edition)"
 * and "Midnights [Clean]" all give "midnights". Curly and straight apostrophes are the same.
 */
export function albumKey(album: string): string {
  return editionBase(withoutStoreSuffixes(album))
    .replace(/[\u2018\u2019\u02bc`]/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase();
}

export interface AlbumVariant {
  name: string;
  /** Distinct tracks listened under this name. */
  tracks: number;
  listens: number;
}

/**
 * The name an album's editions are stored under: an edition over the plain title (the deluxe or later edition
 * holds every track of the first one), then the one with the most tracks heard, then the most listens, then the
 * one with more capitals (a label's stylised "MUSIC" over a service's "Music").
 */
export function pickAlbum(variants: readonly AlbumVariant[]): string {
  const capitals = (n: string) => n.replace(/[^\p{Lu}]/gu, "").length;
  const [best] = [...variants].sort(
    (a, b) =>
      Number(isEdition(b.name)) - Number(isEdition(a.name)) ||
      b.tracks - a.tracks ||
      b.listens - a.listens ||
      capitals(b.name) - capitals(a.name) ||
      a.name.localeCompare(b.name),
  );
  return withoutStoreSuffixes(best!.name);
}

/** Whether an album name may need renaming (so that ordinary names cost no lookup). */
export function hasEditionMarker(album: string): boolean {
  return ADVISORY.test(album) || RELEASE_TYPE.test(album) || EDITION.test(album);
}
