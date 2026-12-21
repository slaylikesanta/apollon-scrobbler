/** The home's figures, from one period's summary (no I/O, no UI). */
import type { Summary } from "../../api/index.ts";
import { formatCount, formatDays } from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import type { Figure } from "../../ui/kit/items.ts";
import type { Period } from "../explorer/model.ts";
import { explorerPath } from "../paths/index.ts";

/** The leading artist's part of the period's listens, between 0 and 1 (0 with no listens). */
export function share(part: number, total: number): number {
  return total > 0 ? Math.min(1, part / total) : 0;
}

/** "27 %" of something, rounded to a whole percent. */
export const percent = (value: number) => `${Math.round(value * 100)} %`;

/** What the home's band needs: the period's figures, its leading artist and the streaks. */
export interface BandInput {
  summary: Pick<Summary, "listenCount" | "listeningTime" | "artistCount" | "recordingCount">;
  artists: { artist: string; listenCount: number }[];
  streaks: { current: { days: number }; longest: { days: number } | null };
}

/**
 * The home's figures, four columns built the same way: listening time (left out when no player reported
 * durations), listens with the tracks and artists behind them, the leading artist with their share,
 * the current streak with the record.
 */
export function summaryBand(d: BandInput, period: Period): Figure[] {
  const ms = d.summary.listeningTime.totalMs;
  const figures: Figure[] = [];
  if (ms > 0)
    figures.push({
      label: m.stat_time(),
      value: m.count_minutes({ count: formatCount(Math.round(ms / 60_000)) }),
      note: m.home_time_note({ hours: formatCount(Math.round(ms / 3_600_000)) }),
    });
  figures.push({
    label: m.stat_listens(),
    value: formatCount(d.summary.listenCount),
    note: m.home_listens_note({
      tracks: formatCount(d.summary.recordingCount),
      artists: formatCount(d.summary.artistCount),
    }),
  });
  const top = d.artists[0];
  if (top) {
    figures.push({
      label: m.home_top_artist(),
      value: top.artist,
      note: m.home_share({ share: percent(share(top.listenCount, d.summary.listenCount)) }),
      lookup: { kind: "artist", artist: top.artist },
      href: explorerPath({ periode: period, artiste: top.artist }),
    });
  }
  const longest = d.streaks.longest?.days ?? 0;
  figures.push({
    label: m.home_streak(),
    value: formatDays(d.streaks.current.days),
    note: longest > 0 ? m.home_fact_record({ days: formatDays(longest) }) : undefined,
  });
  return figures;
}
