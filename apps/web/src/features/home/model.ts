/** The home's sentence and figures, from one period's summary (no I/O, no UI). */
import type { Summary } from "../../api/index.ts";
import { formatCount, formatPlays } from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import type { Period } from "../explorer/model.ts";

/** "ce mois-ci", "depuis le début": the end of the home's sentence. */
export function periodPhrase(period: Period): string {
  switch (period) {
    case "this_week":
      return m.when_this_week();
    case "this_month":
      return m.when_this_month();
    case "this_year":
      return m.when_this_year();
    case "all_time":
      return m.when_all_time();
  }
}

/**
 * The amount the sentence puts first: minutes when the players reported durations, else listens.
 * "3 834 minutes" / "1 204 écoutes".
 */
export function headline(s: Pick<Summary, "listenCount" | "listeningTime">): string {
  const minutes = Math.round(s.listeningTime.totalMs / 60_000);
  return minutes > 0
    ? m.count_minutes({ count: formatCount(minutes) })
    : formatPlays(s.listenCount);
}

/** "1 204 écoutes · 210 artistes · 543 titres". */
export function recap(s: Pick<Summary, "listenCount" | "artistCount" | "recordingCount">): string {
  return [
    formatPlays(s.listenCount),
    m.count_artists({ count: formatCount(s.artistCount) }),
    m.tracks_count({ count: formatCount(s.recordingCount) }),
  ].join(" · ");
}

/** The leading artist's part of the period's listens, between 0 and 1 (0 with no listens). */
export function share(part: number, total: number): number {
  return total > 0 ? Math.min(1, part / total) : 0;
}

/** "27 %" of something, rounded to a whole percent. */
export const percent = (value: number) => `${Math.round(value * 100)} %`;
