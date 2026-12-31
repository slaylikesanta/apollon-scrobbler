/** The home's opening sentence and figures, from one period's summary (no I/O, no UI). */
import type { Summary } from "../../api/index.ts";
import { formatCount, formatDays, formatPlays } from "../../lib/format/index.ts";
import { rangeLead } from "../../lib/ranges.ts";
import { m } from "../../paraglide/messages.js";
import type { Figure } from "../../ui/kit/items.ts";
import { strong } from "../../ui/kit/statement.ts";
import type { Period } from "../explorer/model.ts";
import { explorerPath } from "../paths/index.ts";

/** The leading artist's part of the period's listens, between 0 and 1 (0 with no listens). */
export function share(part: number, total: number): number {
  return total > 0 ? Math.min(1, part / total) : 0;
}

/** "27 %" of something, rounded to a whole percent. */
export const percent = (value: number) => `${Math.round(value * 100)} %`;

/** What the home's opening needs: the period's figures, its leading artist and the streaks. */
export interface BandInput {
  summary: Pick<Summary, "listenCount" | "listeningTime" | "artistCount" | "recordingCount">;
  artists: { artist: string; listenCount: number }[];
  streaks: { current: { days: number }; longest: { days: number } | null };
}

/**
 * The sentence the home opens with: the period, its minutes and listens (listens alone when no player
 * reported durations), then the leading artist with their share. Figures are marked to stand out.
 */
export function homeStatement(d: BandInput, period: Period): string {
  const minutes = Math.round(d.summary.listeningTime.totalMs / 60_000);
  const lead = rangeLead(period);
  const listens = strong(formatPlays(d.summary.listenCount));
  const first =
    minutes > 0
      ? m.home_statement_time({
          period: lead,
          minutes: strong(m.count_minutes({ count: formatCount(minutes) })),
          listens,
        })
      : m.home_statement_plays({ period: lead, listens });
  const top = d.artists[0];
  if (!top) return first;
  return `${first} ${m.home_statement_top({
    artist: strong(top.artist, explorerPath({ periode: period, artiste: top.artist })),
    share: strong(percent(share(top.listenCount, d.summary.listenCount))),
  })}`;
}

/** The figures under it, built the same way: tracks, artists, the current streak with the record. */
export function homeFigures(d: BandInput): Figure[] {
  const longest = d.streaks.longest?.days ?? 0;
  return [
    { label: m.stat_distinct_tracks(), value: formatCount(d.summary.recordingCount) },
    { label: m.stat_distinct_artists(), value: formatCount(d.summary.artistCount) },
    {
      label: m.home_streak(),
      value: formatDays(d.streaks.current.days),
      note: longest > 0 ? m.home_fact_record({ days: formatDays(longest) }) : undefined,
    },
  ];
}
