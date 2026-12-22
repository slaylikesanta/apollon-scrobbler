/**
 * A year in review, assembled from query results (no I/O here): months, clock, streak, tops with listening
 * time, discoveries and the comparison with the year before. InsightsService.wrapped gathers the inputs.
 */
import type {
  BucketCount,
  ChartEntry,
  Discovery,
  RankedEntity,
  SessionStats,
  Summary,
} from "@scrobbler/types";
import { dayToDate, percentChange } from "./params.ts";

export interface WrappedInput {
  year: number;
  /** Seconds east of UTC. */
  offset: number;
  window: { fromTs: number; toTs: number };
  /** Now, to tell how many days of the year have passed. */
  now: number;
  firstListenedAt: number | null;
  summary: Summary;
  durationMs: number;
  /** Listens per local day (key = days since 1970). */
  days: BucketCount[];
  /** Listens per local month (key = YYYY-MM). */
  months: BucketCount[];
  /** Listens per weekday (key 0 = Monday) and hour. */
  clock: BucketCount[];
  monthTopArtists: ChartEntry[];
  artists: { total: number; items: RankedEntity[] };
  tracks: { total: number; items: RankedEntity[] };
  albums: { total: number; items: RankedEntity[] };
  newArtists: { total: number; items: Discovery[] };
  newTracks: { total: number; items: Discovery[] };
  sessions: SessionStats;
  previous: { summary: Summary; durationMs: number };
}

const DAY = 86_400;

function longestRun(days: number[]): { days: number; from: string; to: string } | null {
  let best: { days: number; from: number; to: number } | null = null;
  for (let i = 0, start = 0; i < days.length; i++) {
    if (i > 0 && days[i] !== days[i - 1]! + 1) start = i;
    if (!best || i - start + 1 > best.days)
      best = { days: i - start + 1, from: days[start]!, to: days[i]! };
  }
  return best ? { days: best.days, from: dayToDate(best.from), to: dayToDate(best.to) } : null;
}

const max = <T extends { listenCount: number }>(rows: T[]): T | null =>
  rows.reduce<T | null>((b, x) => (!b || x.listenCount > b.listenCount ? x : b), null);

export function assembleWrapped(i: WrappedInput) {
  const { year, offset, window } = i;
  const heatmap = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  for (const r of i.clock) heatmap[r.key as number]![r.hour ?? 0] = r.listenCount;
  const hours = Array.from({ length: 24 }, (_, h) => heatmap.reduce((n, d) => n + d[h]!, 0));
  const weekdays = heatmap.map((d) => d.reduce((a, b) => a + b, 0));
  const favouriteHour = hours.some((n) => n > 0) ? hours.indexOf(Math.max(...hours)) : null;

  const monthCounts = new Map(i.months.map((m) => [String(m.key), m.listenCount]));
  const monthTop = new Map(i.monthTopArtists.map((c) => [c.period, c]));
  const months = Array.from({ length: 12 }, (_, m) => {
    const key = `${year}-${String(m + 1).padStart(2, "0")}`;
    const top = monthTop.get(key);
    return {
      month: key,
      listenCount: monthCounts.get(key) ?? 0,
      topArtist: top ? { artist: top.artistName, listenCount: top.listenCount } : null,
    };
  });

  const listeningDays = i.days.map((d) => d.key as number);
  const streak = longestRun(listeningDays);
  const day = max(i.days);
  const month = max(i.months);
  // Days of the year so far (the whole year once it is over), for the daily average.
  const lastDay = Math.floor((Math.min(window.toTs, i.now) + offset) / DAY);
  const firstDay = Math.floor((window.fromTs + offset) / DAY);
  const elapsedDays = Math.max(0, lastDay - firstDay + 1);
  const firstYear =
    i.firstListenedAt === null
      ? year
      : new Date((i.firstListenedAt + offset) * 1000).getUTCFullYear();
  const prev = i.previous;

  return {
    year,
    firstYear,
    utcOffset: offset / 60,
    from: window.fromTs,
    to: window.toTs,
    ...i.summary,
    listeningTimeMs: i.durationMs,
    activeDays: listeningDays.length,
    averagePerDay: elapsedDays ? Math.round((i.summary.listenCount / elapsedDays) * 10) / 10 : 0,
    longestStreakDays: streak?.days ?? 0,
    longestStreak: streak,
    busiestDay: day ? { date: dayToDate(day.key as number), listenCount: day.listenCount } : null,
    busiestMonth: month ? { month: String(month.key), listenCount: month.listenCount } : null,
    favouriteHour:
      favouriteHour === null ? null : { hour: favouriteHour, listenCount: hours[favouriteHour]! },
    months,
    hours,
    weekdays,
    topArtists: i.artists.items.map((a) => ({
      artist: a.artistName,
      listenCount: a.listenCount,
      listeningTimeMs: a.listeningTimeMs,
    })),
    topTracks: i.tracks.items.map((t) => ({
      artist: t.artistName,
      track: t.trackName ?? "",
      album: t.releaseName ?? null,
      listenCount: t.listenCount,
      listeningTimeMs: t.listeningTimeMs,
    })),
    topAlbums: i.albums.items.map((a) => ({
      artist: a.artistName,
      album: a.releaseName ?? "",
      listenCount: a.listenCount,
      listeningTimeMs: a.listeningTimeMs,
    })),
    topCounts: {
      artists: i.artists.total,
      recordings: i.tracks.total,
      releases: i.albums.total,
    },
    newArtists: i.newArtists.total,
    newTracks: i.newTracks.total,
    topDiscoveries: i.newArtists.items,
    topNewTracks: i.newTracks.items,
    longestSession: i.sessions.longest,
    sessionCount: i.sessions.sessionCount,
    previousYear:
      prev.summary.listenCount === 0
        ? null
        : {
            year: year - 1,
            listenCount: prev.summary.listenCount,
            artistCount: prev.summary.artistCount,
            recordingCount: prev.summary.recordingCount,
            listeningTimeMs: prev.durationMs,
            listenChange: percentChange(i.summary.listenCount, prev.summary.listenCount),
            artistChange: percentChange(i.summary.artistCount, prev.summary.artistCount),
            timeChange: percentChange(i.durationMs, prev.durationMs),
          },
  };
}

export type WrappedReview = ReturnType<typeof assembleWrapped>;
