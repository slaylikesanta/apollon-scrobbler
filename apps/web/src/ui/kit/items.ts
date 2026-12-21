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
  href?: string;
  lookup?: Lookup;
  mbid?: string | null;
  youtube?: string | null;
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

/** One fact in a grid of tiles: a label, a value, a grey detail, and a picture or a link if any. */
export interface Tile {
  label: string;
  value: string;
  detail?: string;
  lookup?: Lookup;
  href?: string;
}
