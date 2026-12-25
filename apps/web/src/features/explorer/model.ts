/**
 * The explorer's state lives in the URL: one period and what is ranked (artists, albums or tracks), or an
 * artist, then one of its albums and/or one of its tracks. ?period=this_year&view=albums, or
 * ?period=this_month&artist=Air&album=Moon%20Safari&track=La%20femme%20d'argent
 */
import type { Entity, Range } from "../../api/index.ts";
import { formatPlays, formatTracks } from "../../lib/format/index.ts";
import { rangeLabel, rangeLead } from "../../lib/ranges.ts";
import { type ReleaseTypes, releaseType } from "../../edge/album-sheet.ts";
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

/** One calendar year, as the explorer's period: "2025". */
export type YearPeriod = `${number}`;
/** What the explorer can be about: the four periods, or one year listened. */
export type ExplorerPeriod = Period | YearPeriod;

export const isYearPeriod = (v: unknown): v is YearPeriod =>
  typeof v === "string" && /^20\d\d$/.test(v);
export const isExplorerPeriod = (v: unknown): v is ExplorerPeriod => isPeriod(v) || isYearPeriod(v);

/**
 * The explorer's choices: the four periods, then the years listened, newest first. The current year is
 * "Cette année" already. A year chosen by its address stays in the list even with no listen.
 */
export function explorerPeriodOptions(years: number[], thisYear: number, chosen: ExplorerPeriod) {
  const listed = new Set(years.filter((y) => y !== thisYear));
  if (isYearPeriod(chosen)) listed.add(Number(chosen));
  return [
    ...periodOptions(),
    ...[...listed].sort((a, b) => b - a).map((y) => ({ value: String(y), label: String(y) })),
  ];
}

/** What the explorer ranks, by its name in the address (`?vue=albums`), and the API's name for it. */
export const VIEWS = {
  artists: "artists",
  albums: "releases",
  tracks: "recordings",
} as const satisfies Record<string, Entity>;
export type RankedView = keyof typeof VIEWS;
/** A ranking, or where the period's listens come from (`?view=sources`). */
export type View = RankedView | "sources";
export const DEFAULT_VIEW: RankedView = "artists";

export const isView = (v: unknown): v is View =>
  typeof v === "string" && (v === "sources" || Object.hasOwn(VIEWS, v));

export interface ExplorerSearch {
  periode?: ExplorerPeriod;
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
  const artiste = text(search.artist);
  return {
    periode: isExplorerPeriod(search.period) ? search.period : undefined,
    vue: !artiste && isView(search.view) ? search.view : undefined,
    artiste,
    album: artiste ? text(search.album) : undefined,
    titre: artiste ? text(search.track) : undefined,
  };
}

/** Tracks listened from a release from which it counts as an album, when its type is not known. */
const ALBUM_TRACKS = 4;

/** An artist's releases, as the artist page lists them. */
interface Release {
  /** Whose release it is: another artist's on a guest's page. */
  artist: string;
  album: string;
  trackCount: number;
}

/**
 * The artist's releases in two grids: albums, then singles and EPs. The catalogue's type decides, for an
 * album made with another artist too; a release it does not have is an album from four tracks listened. Empty groups go.
 */
export function albumGroups<T extends Release>(
  albums: T[],
  artist: string,
  types: ReleaseTypes,
): { kind: "albums" | "singles"; items: T[] }[] {
  const isAlbum = (a: T) => {
    const type = releaseType(types, a.album);
    if (type === "album") return true;
    // Another artist's album may only share its name with a single of this one.
    return type && a.artist === artist ? false : a.trackCount >= ALBUM_TRACKS;
  };
  const groups = [
    { kind: "albums" as const, items: albums.filter(isAlbum) },
    { kind: "singles" as const, items: albums.filter((a) => !isAlbum(a)) },
  ];
  return groups.filter((g) => g.items.length > 0);
}

/**
 * The sentence under an artist's name: their listens in the period and the tracks behind them,
 * "392 écoutes ce mois-ci, sur 37 titres."
 */
export const artistStatement = (
  a: { listenCount: number; trackCount: number },
  period: ExplorerPeriod,
) =>
  m.artist_statement({
    plays: strong(formatPlays(a.listenCount)),
    period: rangeLead(period).toLocaleLowerCase(),
    tracks: strong(formatTracks(a.trackCount)),
  });

/**
 * The sentence under a track's title: its listens in the period, and its best month when there is more than
 * one month to compare. "17 écoutes cette année. Meilleur mois : déc. 2026, avec 9 écoutes."
 */
export function trackStatement(
  listenCount: number,
  period: ExplorerPeriod,
  peak: { month: string; listenCount: number } | null,
): string {
  const plays = strong(formatPlays(listenCount));
  const when = rangeLead(period).toLocaleLowerCase();
  return peak
    ? m.track_statement_peak({
        plays,
        period: when,
        month: strong(peak.month),
        count: formatPlays(peak.listenCount),
      })
    : m.track_statement({ plays, period: when });
}

interface Month {
  /** "2025-03" */
  period: string;
  listenCount: number;
}

/**
 * Every month from the first to the last one listened, the silent ones at zero, so a chart keeps the pace
 * of the calendar: a year without a listen is a gap, not two neighbouring columns.
 */
export function monthSeries(months: Month[]): Month[] {
  const counts = new Map(months.map((x) => [x.period, x.listenCount]));
  const sorted = [...counts.keys()].sort();
  const first = sorted[0];
  const last = sorted.at(-1);
  if (!first || !last) return [];
  const index = (period: string) => {
    const [y, mo] = period.split("-").map(Number);
    return (y ?? 0) * 12 + (mo ?? 1) - 1;
  };
  const series: Month[] = [];
  for (let i = index(first); i <= index(last); i++) {
    const period = `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
    series.push({ period, listenCount: counts.get(period) ?? 0 });
  }
  return series;
}

/**
 * What is written under each column of a month-by-month chart: the first and the last month in full, and
 * between them the year at each January that has room before the next label.
 */
export function monthTicks(periods: string[]): ("month" | "year" | null)[] {
  const n = periods.length;
  const wide = Math.ceil(n * 0.22);
  let free = wide;
  return periods.map((period, i) => {
    if (i === 0 || i === n - 1) return "month";
    if (!period.endsWith("-01") || i < free || i > n - 1 - wide) return null;
    free = i + Math.ceil(n * 0.12);
    return "year";
  });
}

interface Day {
  /** "2026-12-03" */
  period: string;
  listenCount: number;
}

const DAY_MS = 86_400_000;

/** The local day of a Unix time, "2026-12-03", for a viewer `utcOffset` minutes east of UTC. */
export const isoDay = (seconds: number, utcOffset: number) =>
  new Date((seconds + utcOffset * 60) * 1000).toISOString().slice(0, 10);

/** Every day from `first` to `last` ("2026-12-01"), the silent ones at zero: a short period day by day. */
export function daySeries(days: Day[], first: string, last: string): Day[] {
  const counts = new Map(days.map((d) => [d.period, d.listenCount]));
  const series: Day[] = [];
  for (let t = Date.parse(first); t <= Date.parse(last); t += DAY_MS) {
    const period = new Date(t).toISOString().slice(0, 10);
    series.push({ period, listenCount: counts.get(period) ?? 0 });
  }
  return series;
}

/** The periods short enough to be read day by day. */
export const isDaily = (period: ExplorerPeriod) =>
  period === "this_week" || period === "this_month";
