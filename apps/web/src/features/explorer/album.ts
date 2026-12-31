/** An album as the catalogue describes it, beside what was heard of it: its line of facts and the progress through it. */
import type { AlbumSheet } from "../../edge/album-sheet.ts";
import { songKey } from "../../edge/track-sheet.ts";
import {
  formatCount,
  formatDayStringWithYear,
  formatDuration,
  formatTracks,
} from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import { strong } from "../../ui/kit/statement.ts";

export interface AlbumInfo extends Omit<AlbumSheet, "tracks"> {
  trackCount: number;
  heardCount: number;
  /** The tracks never heard, in the album's order. */
  unheard: { title: string; duration: number }[];
}

/** `heard`: every title heard from the artist, on this album or another (a single out before the album counts). */
export function albumInfo(sheet: AlbumSheet, heard: string[]): AlbumInfo {
  const songs = new Set(heard.map(songKey));
  const { tracks, ...facts } = sheet;
  const unheard = tracks.filter((t) => !songs.has(songKey(t.title)));
  return {
    ...facts,
    trackCount: tracks.length,
    heardCount: tracks.length - unheard.length,
    unheard,
  };
}

/** "EP · 16 janv. 1998 · Electro · Parlophone · 10 titres · 44 min": what is not known is left out, and "Album", which the page says. */
export function albumFacts(a: AlbumInfo): string {
  const types = { album: () => "", ep: m.album_type_ep, single: m.album_type_single };
  return [
    a.type && types[a.type](),
    a.releaseDate && formatDayStringWithYear(a.releaseDate),
    a.genres.slice(0, 2).join(", "),
    a.label,
    formatTracks(a.trackCount),
    a.duration > 0 && formatDuration(a.duration),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "7 titres écoutés sur 12." Null for a single track, which is no progress. */
export function albumProgress(a: AlbumInfo): string | null {
  if (a.trackCount < 2) return null;
  const total = formatCount(a.trackCount);
  if (a.unheard.length === 0) return m.album_heard_all({ total: strong(total) });
  const heard = strong(formatTracks(a.heardCount));
  return (a.heardCount <= 1 ? m.album_heard_one : m.album_heard)({ heard, total });
}
