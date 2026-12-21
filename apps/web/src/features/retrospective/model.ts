/** What the retrospective prints, derived from the year in review (no I/O, no React). */
import type { Wrapped } from "../../api/index.ts";
import { formatCount, formatDays, formatHours, formatMonthName } from "../../lib/format/index.ts";
import { dateFormat } from "../../lib/locale.ts";
import { m } from "../../paraglide/messages.js";
import type { Stat } from "../../ui/blocks/index.ts";

/** Every year with a review, newest first. */
export function yearChoices(firstYear: number, thisYear: number): number[] {
  const first = Math.min(firstYear, thisYear);
  return Array.from({ length: thisYear - first + 1 }, (_, i) => thisYear - i);
}

/** The headline figures, each compared with the year before when there was one. */
export function keyStats(w: Wrapped): Stat[] {
  const prev = w.previousYear;
  const vs = prev ? m.retro_vs({ year: prev.year }) : undefined;
  return [
    {
      label: m.retro_listens(),
      value: formatCount(w.listenCount),
      change: prev?.listenChange ?? null,
      hint: vs,
    },
    {
      label: m.ds_listening_time(),
      value: formatHours(w.listeningTimeMs),
      change: prev?.timeChange ?? null,
      hint: vs,
    },
    {
      label: m.retro_artists(),
      value: formatCount(w.artistCount),
      change: prev?.artistChange ?? null,
      hint: vs,
    },
    { label: m.retro_tracks(), value: formatCount(w.recordingCount) },
    { label: m.retro_albums(), value: formatCount(w.releaseCount) },
    { label: m.retro_active_days(), value: formatCount(w.activeDays) },
    { label: m.retro_per_day(), value: formatCount(Math.round(w.averagePerDay)) },
    {
      label: m.moment_longest_streak(),
      value: formatDays(w.longestStreak?.days ?? 0),
    },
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
