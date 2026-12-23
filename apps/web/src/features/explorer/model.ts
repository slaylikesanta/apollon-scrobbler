/**
 * The explorer's state lives in the URL: one period and what is ranked (artists, albums or tracks), or an
 * artist, then one of its albums and/or one of its tracks. ?periode=this_year&vue=albums, or
 * ?periode=this_month&artiste=Air&album=Moon%20Safari&titre=La%20femme%20d'argent
 */
import type { Entity, Range } from "../../api/index.ts";
import { formatPlays, formatTracks } from "../../lib/format/index.ts";
import { rangeLabel, rangeLead } from "../../lib/ranges.ts";
import { m } from "../../paraglide/messages.js";
import { strong } from "../../ui/kit/statement.ts";

/** The only periods offered across the simplified screens (one picker, four choices). */
export const PERIODS = [
  "this_week",
  "this_month",
  "this_year",
  "all_time",
] as const satisfies Range[];
export type Period = (typeof PERIODS)[number];
export const DEFAULT_PERIOD: Period = "this_month";

export const isPeriod = (v: unknown): v is Period =>
  typeof v === "string" && (PERIODS as readonly string[]).includes(v);

export const periodOptions = () => PERIODS.map((value) => ({ value, label: rangeLabel(value) }));

/** What the explorer ranks, by its name in the address (`?vue=albums`), and the API's name for it. */
export const VIEWS = {
  artistes: "artists",
  albums: "releases",
  titres: "recordings",
} as const satisfies Record<string, Entity>;
export type View = keyof typeof VIEWS;
export const DEFAULT_VIEW: View = "artistes";

export const isView = (v: unknown): v is View => typeof v === "string" && Object.hasOwn(VIEWS, v);

export interface ExplorerSearch {
  periode?: Period;
  vue?: View;
  artiste?: string;
  album?: string;
  titre?: string;
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);

/**
 * An album or a track only means something under its artist: without `artiste`, they are dropped.
 * The ranking shown only means something without one.
 */
export function parseExplorerSearch(search: Record<string, unknown>): ExplorerSearch {
  const artiste = text(search.artiste);
  return {
    periode: isPeriod(search.periode) ? search.periode : undefined,
    vue: !artiste && isView(search.vue) ? search.vue : undefined,
    artiste,
    album: artiste ? text(search.album) : undefined,
    titre: artiste ? text(search.titre) : undefined,
  };
}

/** Tracks listened from a release from which it counts as an album. */
const ALBUM_TRACKS = 4;

/** An artist's releases, as the artist page lists them. */
interface Release {
  album: string;
  trackCount: number;
}

/**
 * The artist's releases in two grids: albums (four tracks or more listened from them), then singles
 * and EPs (fewer). The listens carry no release type, so the tracks listened decide. Empty groups go.
 */
export function albumGroups<T extends Release>(
  albums: T[],
): { kind: "albums" | "singles"; items: T[] }[] {
  const groups = [
    { kind: "albums" as const, items: albums.filter((a) => a.trackCount >= ALBUM_TRACKS) },
    { kind: "singles" as const, items: albums.filter((a) => a.trackCount < ALBUM_TRACKS) },
  ];
  return groups.filter((g) => g.items.length > 0);
}

/**
 * The sentence under an artist's name: their listens in the period and the tracks behind them,
 * "392 écoutes ce mois-ci, sur 37 titres."
 */
export const artistStatement = (a: { listenCount: number; trackCount: number }, period: Period) =>
  m.artist_statement({
    plays: strong(formatPlays(a.listenCount)),
    period: rangeLead(period).toLocaleLowerCase(),
    tracks: strong(formatTracks(a.trackCount)),
  });

/**
 * The sentence under a track's title: its listens ever, and its best month when there is more than one
 * month to compare. "17 écoutes en tout. Meilleur mois : déc. 2026, avec 9 écoutes."
 */
export function trackStatement(
  listenCount: number,
  peak: { month: string; listenCount: number } | null,
): string {
  const plays = strong(formatPlays(listenCount));
  return peak
    ? m.track_statement_peak({
        plays,
        month: strong(peak.month),
        count: formatPlays(peak.listenCount),
      })
    : m.track_statement({ plays });
}
