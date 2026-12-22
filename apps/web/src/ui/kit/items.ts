/** What the lists, cards and grids of the kit show: a name, a line under it, a figure, a link and its artwork. */
import type { Lookup } from "../cover/artwork.ts";

export interface Item {
  title: string;
  /** The line under the title (an artist, an album). */
  subtitle?: string;
  /** Where the subtitle leads, when it is a link of its own. */
  subtitleHref?: string;
  /** A middle column in tables (the album of a track). */
  extra?: string;
  extraHref?: string;
  /** The figure on the right or under the title ("312 écoutes"). */
  detail?: string;
  /** Its part of the list's first figure, as a width ("48%"): a thin bar in rows, on wide screens. */
  bar?: string;
  href?: string;
  lookup?: Lookup;
  mbid?: string | null;
  youtube?: string | null;
}

/** Room in pixels for the ranks of a list this long: two digits at least, wider past 99 and 999. */
export const rankWidth = (length: number) => Math.max(20, String(length).length * 8 + 2);

/** A link to one view of a screen, among others. */
export interface Tab {
  label: string;
  href: string;
  current: boolean;
}

export interface Bar {
  label: string;
  value: number;
  /** Shown on hover and to screen readers. */
  title?: string;
  highlight?: boolean;
}

export interface Figure {
  label: string;
  value: string;
  change?: { text: string; up: boolean; against: string };
  /** A small grey line under the label ("record : 21 jours"). */
  note?: string;
  /** A small round photo before the value (an artist). */
  lookup?: Lookup;
  href?: string;
}

/** A media card: a picture on top (round for an artist), a small label, a title, a grey detail. */
export interface Highlight {
  label: string;
  title: string;
  detail?: string;
  lookup: Lookup;
  /** Picture to try when `lookup` finds none (a track without a sleeve: its artist). */
  fallback?: Lookup;
  href?: string;
}

/** One row of facts: a label with a grey detail under it, the value on the right. */
export interface Fact {
  label: string;
  value: string;
  detail?: string;
}
