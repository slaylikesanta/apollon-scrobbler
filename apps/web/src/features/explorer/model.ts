/**
 * The explorer's state lives in the URL: one period, then optionally an artist, then one of its albums
 * and/or one of its tracks. ?periode=this_month&artiste=Air&album=Moon%20Safari&titre=La%20femme%20d'argent
 */
import type { Range } from "../../api/index.ts";
import { rangeLabel } from "../../lib/ranges.ts";

/** The only periods offered across the simplified screens (one picker, four choices). */
export const PERIODS = [
  "this_week",
  "this_month",
  "this_year",
  "all_time",
] as const satisfies Range[];
export type Period = (typeof PERIODS)[number];
export const DEFAULT_PERIOD: Period = "this_month";

export const isPeriod = (v: unknown): v is Period =>
  typeof v === "string" && (PERIODS as readonly string[]).includes(v);

export const periodOptions = () => PERIODS.map((value) => ({ value, label: rangeLabel(value) }));

export interface ExplorerSearch {
  periode?: Period;
  artiste?: string;
  album?: string;
  titre?: string;
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);

/** An album or a track only means something under its artist: without `artiste`, they are dropped. */
export function parseExplorerSearch(search: Record<string, unknown>): ExplorerSearch {
  const artiste = text(search.artiste);
  return {
    periode: isPeriod(search.periode) ? search.periode : undefined,
    artiste,
    album: artiste ? text(search.album) : undefined,
    titre: artiste ? text(search.titre) : undefined,
  };
}
