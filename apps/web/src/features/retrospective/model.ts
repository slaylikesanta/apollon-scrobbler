/** What the retrospective prints, derived from the year in review (no I/O, no UI). */
import type { Wrapped } from "../../api/index.ts";
import {
  formatChange,
  formatCount,
  formatDays,
  formatHours,
  formatMonthName,
  formatPlays,
} from "../../lib/format/index.ts";
import { dateFormat } from "../../lib/locale.ts";
import { m } from "../../paraglide/messages.js";
import type { Figure } from "../../ui/kit/items.ts";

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

/** The headline figures, each compared with the year before when there was one. */
export function keyStats(w: Wrapped): Figure[] {
  const prev = w.previousYear;
  return [
    {
      label: m.stat_listens(),
      value: formatCount(w.listenCount),
      change: change(prev?.listenChange, prev?.year),
    },
    {
      label: m.stat_time(),
      value: w.listeningTimeMs > 0 ? formatHours(w.listeningTimeMs) : "—",
      change: change(prev?.timeChange, prev?.year),
    },
    {
      label: m.stat_artists(),
      value: formatCount(w.artistCount),
      change: change(prev?.artistChange, prev?.year),
    },
    { label: m.stat_tracks(), value: formatCount(w.recordingCount) },
    { label: m.stat_albums(), value: formatCount(w.releaseCount) },
    { label: m.retro_active_days(), value: formatCount(w.activeDays) },
    { label: m.retro_per_day(), value: formatCount(Math.round(w.averagePerDay)) },
    { label: m.retro_longest_streak(), value: formatDays(w.longestStreak?.days ?? 0) },
  ];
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
export function weekdayNames(): string[] {
  const f = dateFormat({ weekday: "short", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(1970, 0, 5 + i))));
}

/** "2 h", or "—" when no client reported durations. */
export const timeLabel = (ms: number) => (ms > 0 ? formatHours(ms) : "—");

/** The months with the most listens first: the top `n` month names, for the summary sentence. */
export function peakMonths(w: Wrapped, n = 3): string[] {
  return [...w.months]
    .filter((x) => x.listenCount > 0)
    .sort((a, b) => b.listenCount - a.listenCount)
    .slice(0, n)
    .map((x) => monthLabel(x.month));
}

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
