/** Durations: "71 h", "1 h 12", "6 h 40", "41 jours" / "41 days". */
import { m } from "../../paraglide/messages.js";
import { formatCount } from "./numbers.ts";

export const formatHours = (ms: number) =>
  m.unit_hours({ count: formatCount(Math.round(ms / 3_600_000)) });

export function formatDuration(seconds: number): string {
  const total = Math.round(seconds / 60);
  const h = Math.floor(total / 60);
  const min = total % 60;
  if (h === 0) return m.unit_minutes({ count: min });
  return min === 0
    ? m.unit_hours_plain({ count: h })
    : m.unit_hours_minutes({ hours: h, minutes: String(min).padStart(2, "0") });
}

export const formatDays = (n: number) =>
  n > 1 ? m.unit_days({ count: formatCount(n) }) : m.unit_day({ count: n });

/** "1 écoute", "2 799 écoutes". */
export const formatPlays = (n: number) =>
  (n === 1 ? m.plays_one : m.plays)({ count: formatCount(n) });

/** "1 titre", "412 titres". */
export const formatTracks = (n: number) =>
  (n === 1 ? m.tracks_one : m.tracks_many)({ count: formatCount(n) });

/** A track's length as players write it: "7:06". */
export const formatTrackLength = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, "0")}`;
