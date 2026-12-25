/**
 * Dates short like the design: "12 janv. 2019" / "12 Jan 2019", "15 nov.", "il y a 6 min" / "6 min ago".
 * Everything is formatted in UTC after shifting by the viewer's offset, so the server render and the
 * browser print the same text (the Worker runs in UTC, the browser in local time).
 */
import { m } from "../../paraglide/messages.js";
import { dateFormat, intlLocale } from "../locale.ts";
import { utcOffset } from "../timezone.ts";

const DAY = 86_400;
const UTC = { timeZone: "UTC" } as const;

const dayMonthYear = () => dateFormat({ day: "numeric", month: "short", year: "numeric", ...UTC });
const dayMonth = () => dateFormat({ day: "numeric", month: "short", ...UTC });
const monthYear = () => dateFormat({ month: "short", year: "numeric", ...UTC });
const monthLong = () => dateFormat({ month: "long", ...UTC });
const clock = () => dateFormat({ hour: "2-digit", minute: "2-digit", ...UTC });
const weekdayShort = () => dateFormat({ weekday: "short", ...UTC });
const numeric = () => dateFormat({ day: "2-digit", month: "2-digit", year: "2-digit", ...UTC });

/** A Unix time as the viewer's wall clock (read it with UTC getters or UTC formatters). */
export const localDate = (seconds: number) => new Date((seconds + utcOffset() * 60) * 1000);
const fromUnix = localDate;
/** "1 nov." → "1er nov.", as French typography wants. */
const firstOfMonth = (s: string) => (intlLocale() === "fr-FR" ? s.replace(/^1 /, "1er ") : s);

export const formatDate = (seconds: number) =>
  firstOfMonth(dayMonthYear().format(fromUnix(seconds)));
export const formatDayMonth = (seconds: number) =>
  firstOfMonth(dayMonth().format(fromUnix(seconds)));
export const formatMonthYear = (seconds: number) => monthYear().format(fromUnix(seconds));
export const formatTime = (seconds: number) => clock().format(fromUnix(seconds));

/**
 * "3 févr. 2021 à 18:42" / "3 Feb 2021, 18:42", always Paris time, wherever the viewer is: when an artist was first
 * and last heard.
 */
export function formatParisDateTime(seconds: number): string {
  const paris = { timeZone: "Europe/Paris" } as const;
  const at = new Date(seconds * 1000);
  const date = dateFormat({ day: "numeric", month: "short", year: "numeric", ...paris });
  const time = dateFormat({ hour: "2-digit", minute: "2-digit", ...paris });
  return m.date_at_time({ date: firstOfMonth(date.format(at)), time: time.format(at) });
}

/** A calendar date string from the API ("2026-11-15") read as a local date. */
export function parseDay(date: string): Date {
  const [y, mo, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (mo ?? 1) - 1, d ?? 1));
}

export const formatDayString = (date: string) => firstOfMonth(dayMonth().format(parseDay(date)));
export const formatDayStringWithYear = (date: string) =>
  firstOfMonth(dayMonthYear().format(parseDay(date)));
export const formatWeekday = (date: string) => weekdayShort().format(parseDay(date));

/** "2025-05" → "mai 2025". */
export function formatPeriodMonth(period: string): string {
  const [y, mo] = period.split("-").map(Number);
  return monthYear().format(new Date(Date.UTC(y ?? 1970, (mo ?? 1) - 1, 1)));
}

/** A date known to the day, the month or the year only: "14 janv. 1990", "janv. 1990", "1990". */
export const formatPartialDate = (date: string) =>
  date.length === 10
    ? formatDayStringWithYear(date)
    : date.length === 7
      ? formatPeriodMonth(date)
      : date;

/** "2025-05" → "Mai". */
export function formatMonthName(period: string): string {
  const [y, mo] = period.split("-").map(Number);
  const name = monthLong().format(new Date(Date.UTC(y ?? 1970, (mo ?? 1) - 1, 1)));
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** How long ago, for lists of listens: "à l'instant", "il y a 6 min", "il y a 3 h", "hier", "il y a 4 j". */
export function formatAgo(seconds: number, now = Date.now() / 1000): string {
  const diff = Math.max(0, now - seconds);
  if (diff < 60) return m.ago_now();
  if (diff < 3600) return m.ago_minutes({ count: Math.floor(diff / 60) });
  if (diff < DAY) return m.ago_hours({ count: Math.floor(diff / 3600) });
  if (diff < 2 * DAY) return m.ago_yesterday();
  if (diff < 30 * DAY) return m.ago_days({ count: Math.floor(diff / DAY) });
  return formatDate(seconds);
}

/** Listens of today show the clock time ("18:42"), yesterday's the day too ("hier 18:42"), older ones how long ago. */
export function formatListenedAt(seconds: number, now = Date.now() / 1000): string {
  const diff = now - seconds;
  if (diff < 3600) return formatAgo(seconds, now);
  const day = (at: number) => localDate(at).toISOString().slice(0, 10);
  if (day(seconds) === day(now)) return formatTime(seconds);
  if (day(seconds) === day(now - DAY)) return `${m.ago_yesterday()} ${formatTime(seconds)}`;
  return formatAgo(seconds, now);
}

/** "12.01.19". */
export const formatNumericDate = (seconds: number) =>
  numeric().format(fromUnix(seconds)).replace(/\//g, ".");

/** "2025-05" of a Unix time, in the viewer's time. */
export const monthKey = (seconds: number) => localDate(seconds).toISOString().slice(0, 7);
