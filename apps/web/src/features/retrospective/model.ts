/** What the retrospective prints, derived from the year in review (no I/O, no UI). */
import type { Wrapped } from "../../api/index.ts";
import {
  formatChange,
  formatCount,
  formatDate,
  formatDayStringWithYear,
  formatDays,
  formatDuration,
  formatHours,
  formatMonthName,
  formatPlays,
} from "../../lib/format/index.ts";
import { dateFormat } from "../../lib/locale.ts";
import { m } from "../../paraglide/messages.js";
import type { Bar, Fact, Figure, Highlight, Tab } from "../../ui/kit/items.ts";
import { strong } from "../../ui/kit/statement.ts";
import type { ExplorerPeriod } from "../explorer/model.ts";
import { explorerPath } from "../paths/index.ts";

/** A year as the explorer's period: the current one is "Cette année" there. */
export const yearPeriod = (year: number, thisYear: number): ExplorerPeriod =>
  year === thisYear ? "this_year" : `${year}`;

/** The years to choose from, newest first: those with listens, and the one shown even without any. */
export function yearTabs(years: number[], shown: number, href: (year: number) => string): Tab[] {
  return [...new Set([...years, shown])]
    .sort((a, b) => b - a)
    .map((y) => ({ label: String(y), href: href(y), current: y === shown }));
}

/** A change against the year before, or nothing when that year had none to compare. */
function change(percent: number | null | undefined, year: number | undefined): Figure["change"] {
  if (percent === null || percent === undefined || year === undefined) return undefined;
  return { text: formatChange(percent), up: percent >= 0, against: m.retro_vs({ year }) };
}

/** Whole minutes from milliseconds. */
const minutesOf = (ms: number) => Math.round(ms / 60_000);

const percentChange = (now: number, before: number) =>
  before > 0 ? Math.round(((now - before) / before) * 1000) / 10 : null;

/** Days of the year so far (all of it once it is over). */
function yearDays(w: Wrapped): number {
  const end = Math.min(w.to, Date.now() / 1000);
  return Math.max(w.activeDays, Math.round((end - w.from) / 86_400));
}

/**
 * The sentence the year opens with: its minutes and the days they make (its listens and the daily
 * average when no player reported durations), then the change against the year before.
 * "En 2026, tu as écouté 99 634 minutes de musique, soit 69 jours, −21 % par rapport à 2025."
 */
export function yearStatement(w: Wrapped): string {
  const prev = w.previousYear;
  const minutes = minutesOf(w.listeningTimeMs);
  const delta = (p: number | null | undefined) =>
    p === null || p === undefined || !prev
      ? ""
      : m.retro_hero_change({ change: strong(formatChange(p)), year: prev.year });
  if (minutes > 0) {
    return m.retro_statement_time({
      year: w.year,
      minutes: strong(m.count_minutes({ count: formatCount(minutes) })),
      days: strong(formatDays(Math.max(1, Math.round(minutes / 1440)))),
      change: delta(prev?.timeChange),
    });
  }
  return m.retro_statement_plays({
    year: w.year,
    listens: strong(formatPlays(w.listenCount)),
    count: strong(formatCount(Math.round(w.averagePerDay))),
    change: delta(prev?.listenChange),
  });
}

/**
 * The figures under it, four equal columns each with a grey line: listens (or the daily average when
 * the sentence already gives the listens), artists and tracks against the year before, days with a listen.
 */
export function yearFigures(w: Wrapped): Figure[] {
  const prev = w.previousYear;
  const timed = w.listeningTimeMs > 0;
  return [
    timed
      ? {
          label: m.stat_listens(),
          value: formatCount(w.listenCount),
          change: change(prev?.listenChange, prev?.year),
        }
      : {
          label: m.retro_per_day(),
          value: formatCount(Math.round(w.averagePerDay)),
          note: m.retro_per_day_note(),
        },
    {
      label: m.stat_distinct_artists(),
      value: formatCount(w.artistCount),
      change: change(prev?.artistChange, prev?.year),
    },
    {
      label: m.stat_distinct_tracks(),
      value: formatCount(w.recordingCount),
      change: prev
        ? change(percentChange(w.recordingCount, prev.recordingCount), prev.year)
        : undefined,
    },
    {
      label: m.retro_active_days(),
      value: formatCount(w.activeDays),
      note: m.retro_days_out_of({ total: formatCount(yearDays(w)) }),
    },
  ];
}

/** One chart and the sentence that says what it shows. */
export interface Chart {
  bars: Bar[];
  takeaway: string | null;
}

/** The index of the highest value, or -1 when all are zero. */
function peakIndex(values: number[]): number {
  let best = -1;
  values.forEach((v, i) => {
    if (v > 0 && (best < 0 || v > values[best]!)) best = i;
  });
  return best;
}

/** Listens month by month, initials under the bars, the biggest month in a sentence. */
export function monthChart(w: Wrapped): Chart {
  const peak = peakIndex(w.months.map((x) => x.listenCount));
  const bars = w.months.map((x, i) => ({
    label: monthShort(x.month).slice(0, 1),
    value: x.listenCount,
    title: m.retro_month_bar({ month: monthLabel(x.month), count: formatPlays(x.listenCount) }),
    highlight: i === peak,
  }));
  const best = w.months[peak];
  const takeaway = !best
    ? null
    : best.topArtist
      ? m.retro_month_takeaway({
          month: monthLabel(best.month),
          count: formatPlays(best.listenCount),
          artist: best.topArtist.artist,
        })
      : m.retro_month_takeaway_plain({
          month: monthLabel(best.month),
          count: formatPlays(best.listenCount),
        });
  return { bars, takeaway };
}

/** Listens hour by hour (local time), labels every six hours, the favourite hour in a sentence. */
export function hourChart(w: Wrapped): Chart {
  const peak = peakIndex(w.hours);
  return {
    bars: w.hours.map((n, h) => ({
      label: `${h} h`,
      value: n,
      title: m.retro_hour_bar({ hour: h, count: formatPlays(n) }),
      highlight: h === peak,
    })),
    takeaway: peak < 0 ? null : m.retro_hour_takeaway({ hour: peak }),
  };
}

/** Listens per weekday, Monday first, the busiest day in a sentence. */
export function dayChart(w: Wrapped): Chart {
  const peak = peakIndex(w.weekdays);
  const short = weekdayNames();
  const long = weekdayNames("long");
  return {
    bars: w.weekdays.map((n, i) => ({
      label: short[i] ?? "",
      value: n,
      title: `${long[i]} · ${formatPlays(n)}`,
      highlight: i === peak,
    })),
    takeaway: peak < 0 ? null : m.retro_day_takeaway({ day: long[peak] ?? "" }),
  };
}

/** The artist who led the most months (at least two), leaving out `except` (already named). */
function mostLoyal(w: Wrapped, except?: string): { artist: string; months: number } | null {
  const led = new Map<string, number>();
  for (const x of w.months) {
    const name = x.topArtist?.artist;
    if (name && name !== except) led.set(name, (led.get(name) ?? 0) + 1);
  }
  let best: { artist: string; months: number } | null = null;
  for (const [artist, months] of led) if (!best || months > best.months) best = { artist, months };
  return best && best.months >= 2 ? best : null;
}

/** "3 722 min · 2 799 écoutes": the same two measures on every favourite. */
const amount = (ms: number, listens: number) =>
  ms > 0
    ? `${m.count_min({ count: formatCount(minutesOf(ms)) })} · ${formatPlays(listens)}`
    : formatPlays(listens);

/**
 * The year's favourites as compact media rows: the artist, the track and the album of the year, then
 * the discovery. When the track comes from the album, the album says so and the track's place goes to
 * the most faithful other artist, so no picture shows twice.
 */
export function favourites(w: Wrapped, periode: ExplorerPeriod): Highlight[] {
  const artist = w.topArtists[0];
  const track = w.topTracks[0];
  const album = w.topAlbums[0];
  const found = w.topDiscoveries[0];
  const fromAlbum = Boolean(
    track && album && track.artist === album.artist && track.album === album.album,
  );
  const loyal = fromAlbum ? mostLoyal(w, artist?.artist) : null;
  const list: (Highlight | undefined | null)[] = [
    artist && {
      label: m.retro_record_artist(),
      title: artist.artist,
      detail: amount(artist.listeningTimeMs, artist.listenCount),
      lookup: { kind: "artist", artist: artist.artist },
      href: explorerPath({ periode, artiste: artist.artist }),
    },
    track && !fromAlbum
      ? {
          label: m.retro_record_track(),
          title: track.track,
          detail: `${track.artist} · ${amount(track.listeningTimeMs, track.listenCount)}`,
          lookup: { kind: "album", artist: track.artist, album: track.album, track: track.track },
          fallback: { kind: "artist", artist: track.artist },
          href: explorerPath({ periode, artiste: track.artist, titre: track.track }),
        }
      : null,
    album && {
      label: m.retro_record_album(),
      title: album.album,
      detail:
        fromAlbum && track
          ? m.retro_album_with_track({ track: track.track })
          : `${album.artist} · ${amount(album.listeningTimeMs, album.listenCount)}`,
      lookup: { kind: "album", artist: album.artist, album: album.album },
      href: explorerPath({ periode, artiste: album.artist, album: album.album }),
    },
    loyal && {
      label: m.retro_record_loyal(),
      title: loyal.artist,
      detail: m.retro_record_loyal_detail({ count: loyal.months }),
      lookup: { kind: "artist", artist: loyal.artist },
      href: explorerPath({ periode, artiste: loyal.artist }),
    },
    found && {
      label: m.retro_record_discovery(),
      title: found.artistName,
      detail: m.retro_found_detail({
        listens: formatPlays(found.listenCount),
        date: formatDate(found.firstListenedAt),
      }),
      lookup: { kind: "artist", artist: found.artistName },
      href: explorerPath({ periode, artiste: found.artistName }),
    },
  ];
  return list.filter((h): h is Highlight => Boolean(h));
}

/**
 * The year's records, each a label, a value and a grey detail, most telling first: streak, record day
 * (with the longest session when it fell that day), longest session otherwise, strongest month,
 * favourite weekday and hour, sessions. Cut to whole rows of three (and of two): 3 or 6.
 */
export function records(w: Wrapped): Fact[] {
  const day = w.busiestDay;
  const session = w.longestSession;
  const sessionDay = session ? formatDate(session.startedAt) : null;
  const sameDay = Boolean(day && sessionDay && formatDayStringWithYear(day.date) === sessionDay);
  const hour = w.favouriteHour;
  const weekday = w.weekdays.some((n) => n > 0) ? peakIndex(w.weekdays) : null;
  const month = w.months.some((x) => x.listenCount > 0)
    ? w.months[peakIndex(w.months.map((x) => x.listenCount))]
    : null;
  const list: (Fact | null)[] = [
    w.longestStreak && w.longestStreak.days > 0
      ? {
          label: m.retro_longest_streak(),
          value: formatDays(w.longestStreak.days),
          detail: m.retro_streak_value({
            from: formatDayStringWithYear(w.longestStreak.from),
            to: formatDayStringWithYear(w.longestStreak.to),
          }),
        }
      : null,
    day
      ? {
          label: m.retro_record_day(),
          value: formatPlays(day.listenCount),
          detail:
            sameDay && session
              ? m.retro_record_day_session({
                  date: formatDayStringWithYear(day.date),
                  duration: formatDuration(session.endedAt - session.startedAt),
                })
              : formatDayStringWithYear(day.date),
        }
      : null,
    session && !sameDay
      ? {
          label: m.retro_longest_session(),
          value: formatDuration(session.endedAt - session.startedAt),
          detail: `${formatPlays(session.listenCount)} · ${sessionDay}`,
        }
      : null,
    month
      ? {
          label: m.retro_record_month(),
          value: capitalize(monthLabel(month.month)),
          detail: month.topArtist
            ? m.retro_record_month_detail({
                listens: formatPlays(month.listenCount),
                artist: month.topArtist.artist,
              })
            : formatPlays(month.listenCount),
        }
      : null,
    weekday !== null
      ? {
          label: m.retro_favourite_day(),
          value: capitalize(weekdayNames("long")[weekday] ?? ""),
          detail: formatPlays(w.weekdays[weekday] ?? 0),
        }
      : null,
    hour
      ? {
          label: m.retro_favourite_hour(),
          value: m.retro_hour_value({ hour: hour.hour }),
          detail: formatPlays(hour.listenCount),
        }
      : null,
    w.sessionCount > 0
      ? {
          label: m.retro_sessions(),
          value: formatCount(w.sessionCount),
          detail: m.retro_sessions_detail({
            count: formatCount(Math.round(w.listenCount / w.sessionCount)),
          }),
        }
      : null,
  ];
  const rows = list.filter((r): r is Fact => r !== null);
  return rows.length >= 6 ? rows.slice(0, 6) : rows.length >= 3 ? rows.slice(0, 3) : rows;
}

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const monthLabel = (period: string) => formatMonthName(period);
/** "2026-06" → "juin", "2026-07" → "juil." (the locale's own short names: no two alike). */
export function monthShort(period: string): string {
  const [y, mo] = period.split("-").map(Number);
  const name = dateFormat({ month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(y ?? 1970, (mo ?? 1) - 1, 1)),
  );
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Weekday names, Monday first (1970-01-05 was a Monday). */
export function weekdayNames(width: "short" | "long" = "short"): string[] {
  const f = dateFormat({ weekday: width, timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(1970, 0, 5 + i))));
}

/** "2 h", or "—" when no client reported durations. */
export const timeLabel = (ms: number) => (ms > 0 ? formatHours(ms) : "—");

/** "3 834 minutes" (what a top shows when durations are known), else "1 204 écoutes". */
export function minutesOrPlays(ms: number, listens: number): string {
  const minutes = Math.round(ms / 60_000);
  return minutes > 0 ? m.count_minutes({ count: formatCount(minutes) }) : formatPlays(listens);
}

/** The year's sentence: "3 834 minutes" or "1 204 écoutes", whichever the year knows. */
export const yearAmount = (w: Wrapped) => minutesOrPlays(w.listeningTimeMs, w.listenCount);

/** The year to show from `?year=`: a whole number between 2002 (the first year the API has) and this one. */
export function parseYear(value: string | null, thisYear: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 2002 && n <= thisYear ? n : thisYear;
}
