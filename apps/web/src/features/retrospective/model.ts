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
import type { Bar, Fact, Figure, Highlight } from "../../ui/kit/items.ts";
import type { Period } from "../explorer/model.ts";
import { explorerPath } from "../paths/index.ts";

/** Every year with a review, newest first. */
export function yearChoices(firstYear: number, thisYear: number): number[] {
  const first = Math.min(firstYear, thisYear);
  return Array.from({ length: thisYear - first + 1 }, (_, i) => thisYear - i);
}

/** A change against the year before, or nothing when that year had none to compare. */
function change(percent: number | null | undefined, year: number | undefined): Figure["change"] {
  if (percent === null || percent === undefined || year === undefined) return undefined;
  return { text: formatChange(percent), up: percent >= 0, against: m.retro_vs({ year }) };
}

/** Whole minutes from milliseconds. */
const minutesOf = (ms: number) => Math.round(ms / 60_000);

/**
 * The year told in one sentence, before any figure: "En 2026, tu as écouté 20 837 minutes de musique,
 * soit 14 jours, sur 6 100 titres de 1 752 artistes." Listens stand in when no duration is known.
 */
export function story(w: Wrapped): string {
  const minutes = minutesOf(w.listeningTimeMs);
  const tracks = formatCount(w.recordingCount);
  const artists = formatCount(w.artistCount);
  return minutes > 0
    ? m.retro_story({
        year: w.year,
        minutes: formatCount(minutes),
        days: formatDays(Math.max(1, Math.round(minutes / 1440))),
        tracks,
        artists,
      })
    : m.retro_story_plays({ year: w.year, listens: formatCount(w.listenCount), tracks, artists });
}

/**
 * The year's figures in one row, each with its change against the year before written out:
 * minutes (when known), listens, artists, tracks, days with a listen.
 */
export function yearFigures(w: Wrapped): Figure[] {
  const prev = w.previousYear;
  const minutes = minutesOf(w.listeningTimeMs);
  return [
    ...(minutes > 0
      ? [
          {
            label: m.stat_minutes(),
            value: formatCount(minutes),
            change: change(prev?.timeChange, prev?.year),
          },
        ]
      : []),
    {
      label: m.stat_listens(),
      value: formatCount(w.listenCount),
      change: change(prev?.listenChange, prev?.year),
    },
    {
      label: m.stat_artists(),
      value: formatCount(w.artistCount),
      change: change(prev?.artistChange, prev?.year),
    },
    { label: m.stat_tracks(), value: formatCount(w.recordingCount) },
    { label: m.retro_active_days(), value: formatCount(w.activeDays) },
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

/** Days of the year so far (all of it once it is over). */
function yearDays(w: Wrapped): number {
  const end = Math.min(w.to, Date.now() / 1000);
  return Math.max(w.activeDays, Math.round((end - w.from) / 86_400));
}

/**
 * The year's favourites as media cards: artist, track, album and discovery of the year, each with its
 * picture (a track without a sleeve falls back to its artist's photo) and a link to its page.
 */
export function favourites(w: Wrapped, periode: Period): Highlight[] {
  const total = w.listeningTimeMs;
  const artist = w.topArtists[0];
  const track = w.topTracks[0];
  const album = w.topAlbums[0];
  const found = w.topDiscoveries[0];
  const list: (Highlight | undefined)[] = [
    artist && {
      label: m.retro_record_artist(),
      title: artist.artist,
      detail:
        total > 0 && artist.listeningTimeMs > 0
          ? m.retro_record_artist_detail({
              minutes: m.count_minutes({ count: formatCount(minutesOf(artist.listeningTimeMs)) }),
              share: `${Math.round((artist.listeningTimeMs / total) * 100)} %`,
            })
          : formatPlays(artist.listenCount),
      lookup: { kind: "artist", artist: artist.artist },
      href: explorerPath({ periode, artiste: artist.artist }),
    },
    track && {
      label: m.retro_record_track(),
      title: track.track,
      detail: `${track.artist} · ${formatPlays(track.listenCount)}`,
      lookup: { kind: "album", artist: track.artist, album: track.album, track: track.track },
      fallback: { kind: "artist", artist: track.artist },
      href: explorerPath({ periode: "all_time", artiste: track.artist, titre: track.track }),
    },
    album && {
      label: m.retro_record_album(),
      title: album.album,
      detail: `${album.artist} · ${formatPlays(album.listenCount)}`,
      lookup: { kind: "album", artist: album.artist, album: album.album },
      href: explorerPath({ periode, artiste: album.artist, album: album.album }),
    },
    found && {
      label: m.retro_record_discovery(),
      title: found.artistName,
      detail: `${m.retro_found_on({ date: formatDate(found.firstListenedAt) })} · ${formatPlays(found.listenCount)}`,
      lookup: { kind: "artist", artist: found.artistName },
      href: explorerPath({ periode, artiste: found.artistName }),
    },
  ];
  return list.filter((h): h is Highlight => Boolean(h));
}

/**
 * The year's records as rows, in pairs (an odd last row is dropped, so two columns end even): streak,
 * record day (with the longest session when it fell the same day), days with a listen, the most faithful
 * artist (another than the artist of the year), favourite hour.
 */
export function records(w: Wrapped): Fact[] {
  const day = w.busiestDay;
  const session = w.longestSession;
  const sessionDay = session ? formatDate(session.startedAt) : null;
  const sameDay = day && sessionDay && formatDayStringWithYear(day.date) === sessionDay;
  const loyal = mostLoyal(w, w.topArtists[0]?.artist);
  const hour = w.favouriteHour;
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
    w.activeDays > 0
      ? {
          label: m.retro_active_days(),
          value: m.retro_days_of({
            count: formatCount(w.activeDays),
            total: formatCount(yearDays(w)),
          }),
          detail: m.retro_per_day_detail({ count: formatCount(Math.round(w.averagePerDay)) }),
        }
      : null,
    loyal
      ? {
          label: m.retro_record_loyal(),
          value: loyal.artist,
          detail: m.retro_record_loyal_detail({ count: loyal.months }),
        }
      : null,
    hour
      ? {
          label: m.retro_favourite_hour(),
          value: m.retro_hour_value({ hour: hour.hour }),
          detail: formatPlays(hour.listenCount),
        }
      : null,
  ];
  const rows = list.filter((r): r is Fact => r !== null);
  return rows.length % 2 === 1 && rows.length > 1 ? rows.slice(0, -1) : rows;
}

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

/** The year to show from `?annee=`: a whole number between the first year with listens and this one. */
export function parseYear(value: string | null, thisYear: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1970 && n <= thisYear ? n : thisYear;
}
