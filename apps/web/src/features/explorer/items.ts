/** Top artists, albums and tracks of a period as the kit's items, with their links into the explorer. */
import type { TopItem } from "../../api/index.ts";
import { barWidth, formatCount, formatPlays } from "../../lib/format/index.ts";
import type { Item } from "../../ui/kit/items.ts";
import { explorerPath } from "../paths/index.ts";
import type { Period, RankedView } from "./model.ts";

const artistItem = (a: TopItem, periode: Period): Item => ({
  title: a.artist,
  detail: formatPlays(a.listenCount),
  href: explorerPath({ periode, artiste: a.artist }),
  lookup: { kind: "artist", artist: a.artist },
});

const albumItem = (a: TopItem, periode: Period): Item => ({
  title: a.album ?? "",
  subtitle: a.artist,
  subtitleHref: explorerPath({ periode, artiste: a.artist }),
  detail: formatPlays(a.listenCount),
  href: explorerPath({ periode, artiste: a.artist, album: a.album ?? undefined }),
  mbid: a.mbids?.release,
  lookup: { kind: "album", artist: a.artist, album: a.album },
});

/** A track's page always covers all time, so its link does too; its figure sits under a column head. */
const trackItem = (t: TopItem, periode: Period): Item => ({
  title: t.track ?? "",
  subtitle: t.artist,
  subtitleHref: explorerPath({ periode, artiste: t.artist }),
  extra: t.album ?? "",
  extraHref: t.album ? explorerPath({ periode, artiste: t.artist, album: t.album }) : undefined,
  detail: formatCount(t.listenCount),
  href: explorerPath({ periode: "all_time", artiste: t.artist, titre: t.track ?? undefined }),
  mbid: t.mbids?.release,
  lookup: { kind: "album", artist: t.artist, album: t.album, track: t.track },
});

const BUILDERS = { artists: artistItem, albums: albumItem, tracks: trackItem } as const;

export const topItems = (view: RankedView, items: TopItem[], periode: Period): Item[] =>
  items.map((item) => ({
    ...BUILDERS[view](item, periode),
    bar: barWidth(item.listenCount, items[0]?.listenCount ?? 0),
  }));
