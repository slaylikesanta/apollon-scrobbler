/**
 * Where a period's listens come from, as the sources view shows it: the sentence it opens with, the platforms
 * with their share and tone, the same platforms year by year, and what sent the listens.
 */
import type { PlatformCount, Sources } from "../../api/index.ts";
import { barWidth, formatCount, formatPlays, formatShare } from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import { strong } from "../../ui/kit/statement.ts";
import { senderName } from "../listens/source.ts";
import { explorerPath } from "../paths/paths.ts";
import type { ExplorerPeriod } from "./model.ts";

/** Tones a platform can take, from the most listened one; the ones after, and listens naming none, share the last. */
export const TONES = 6;

/** A share of the listens: whole above 10 %, one decimal under, and "< 0,1 %" rather than a 0 for a few listens. */
function share(count: number, total: number): string {
  const part = total > 0 ? count / total : 0;
  if (part > 0 && part < 0.001) return `< ${formatShare(0.001, 1)}`;
  return formatShare(part, part < 0.1 ? 1 : 0);
}

/** "Spotify compte pour 55 % des écoutes, Apple Music pour 17 %." Only platforms the listens name. */
export function sourcesStatement(sources: Pick<Sources, "platforms" | "total">): string {
  const [first, second] = sources.platforms.filter((p) => p.platform !== null);
  if (!first) return m.sources_statement_none();
  const one = {
    first: strong(first.platform ?? ""),
    firstShare: share(first.listenCount, sources.total),
  };
  return second
    ? m.sources_statement_two({
        ...one,
        second: strong(second.platform ?? ""),
        secondShare: share(second.listenCount, sources.total),
      })
    : m.sources_statement_one(one);
}

export interface SourceRow {
  name: string;
  /** Position among the tones (0 = the most listened platform); absent for a row without a tone. */
  tone?: number;
  count: string;
  share: string;
  /** Its part of the first row, as a width. */
  bar: string;
  /** A platform's most listened artists, each leading to the artist in the same period. */
  artists?: { name: string; href: string; detail: string }[];
}

/** A platform's tone: its rank in the period, the same in every year; listens naming none take the last. */
function toneOf(platforms: PlatformCount[]): (platform: string | null) => number {
  const named = platforms.filter((p) => p.platform !== null).map((p) => p.platform);
  return (platform) => {
    const i = platform === null ? -1 : named.indexOf(platform);
    return i < 0 ? TONES - 1 : Math.min(i, TONES - 1);
  };
}

const platformLabel = (platform: string | null) => platform ?? m.sources_unknown();

export function platformRows(
  sources: Pick<Sources, "platforms" | "total">,
  periode?: ExplorerPeriod,
): SourceRow[] {
  const tone = toneOf(sources.platforms);
  const max = sources.platforms[0]?.listenCount ?? 0;
  return sources.platforms.map((p) => ({
    name: platformLabel(p.platform),
    tone: tone(p.platform),
    count: formatCount(p.listenCount),
    share: share(p.listenCount, sources.total),
    bar: barWidth(p.listenCount, max),
    artists: p.artists.map((a) => ({
      name: a.artist,
      href: explorerPath({ periode, artiste: a.artist }),
      detail: formatPlays(a.listenCount),
    })),
  }));
}

export function clientRows(sources: Pick<Sources, "clients" | "total">): SourceRow[] {
  const max = sources.clients[0]?.listenCount ?? 0;
  return sources.clients.map((c) => ({
    name: c.client === null ? m.sources_unknown() : senderName(c.client, m.source_import()),
    count: formatCount(c.listenCount),
    share: share(c.listenCount, sources.total),
    bar: barWidth(c.listenCount, max),
  }));
}

export interface YearRow {
  year: number;
  /** The year's first platform and its share of the year: "Spotify · 92 %". */
  lead: string;
  /** Every platform of the year, in the period's order, each as wide as its listens. */
  parts: { name: string; tone: number; weight: number; detail: string }[];
}

/** Newest year first. */
export function yearRows(sources: Pick<Sources, "platforms" | "years">): YearRow[] {
  const tone = toneOf(sources.platforms);
  const order = sources.platforms.map((p) => p.platform);
  return sources.years
    .map((y) => {
      const top = y.platforms[0];
      return {
        year: y.year,
        lead: top
          ? `${platformLabel(top.platform)} · ${share(top.listenCount, y.listenCount)}`
          : "",
        parts: [...y.platforms]
          .sort((a, b) => order.indexOf(a.platform) - order.indexOf(b.platform))
          .map((p) => ({
            name: platformLabel(p.platform),
            tone: tone(p.platform),
            weight: p.listenCount,
            detail: `${platformLabel(p.platform)} · ${formatCount(p.listenCount)} · ${share(p.listenCount, y.listenCount)}`,
          })),
      };
    })
    .reverse();
}
