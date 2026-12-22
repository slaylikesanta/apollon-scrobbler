/** The full lists behind the retrospective ("Voir tout"): their titles, columns and rows (no I/O, no UI). */
import type { YearList } from "../../api/index.ts";
import { formatCount, formatDate } from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import type { Item } from "../../ui/kit/items.ts";
import type { Period } from "../explorer/model.ts";
import { explorerPath, type YearListSlug } from "../paths/index.ts";
import { minutesOrPlays } from "./model.ts";

/** Rows loaded at a time. */
export const LIST_PAGE = 50;

export function listTitle(list: YearListSlug): string {
  switch (list) {
    case "artistes":
      return m.top_artists();
    case "titres":
      return m.top_tracks();
    case "albums":
      return m.top_albums();
    case "nouveaux-artistes":
      return m.retro_new_artists();
    case "nouveaux-titres":
      return m.retro_new_tracks();
  }
}

type Rows = YearList["items"];

/** Whether the list is ranked by listening time: a top of a year whose listens carried durations. */
export const isTimed = (rows: { listeningTimeMs?: number | null }[]) =>
  rows.some((r) => (r.listeningTimeMs ?? 0) > 0);

/** The line under the title: how many, which year, in what order. */
export function listLead(page: Pick<YearList, "total" | "year" | "items">): string {
  const values = { count: formatCount(page.total), year: page.year };
  return isTimed(page.items) ? m.retro_list_by_time(values) : m.retro_list_by_listens(values);
}

/** Rows of the table: the listens at the end; the listening time or the discovery date in the middle. */
export function listItems(rows: Rows, periode: Period): Item[] {
  return rows.map((r) => {
    const artist = r.artistName;
    const row = {
      detail: formatCount(r.listenCount),
      extra: r.firstListenedAt
        ? formatDate(r.firstListenedAt)
        : r.listeningTimeMs
          ? minutesOrPlays(r.listeningTimeMs, r.listenCount)
          : "",
    };
    const byArtist = { subtitle: artist, subtitleHref: explorerPath({ periode, artiste: artist }) };
    if (r.trackName)
      return {
        ...row,
        ...byArtist,
        title: r.trackName,
        // A track's page always covers all time.
        href: explorerPath({ periode: "all_time", artiste: artist, titre: r.trackName }),
        lookup: { kind: "album", artist, album: r.releaseName, track: r.trackName },
      };
    if (r.releaseName)
      return {
        ...row,
        ...byArtist,
        title: r.releaseName,
        href: explorerPath({ periode, artiste: artist, album: r.releaseName }),
        lookup: { kind: "album", artist, album: r.releaseName },
      };
    return {
      ...row,
      title: artist,
      href: explorerPath({ periode, artiste: artist }),
      lookup: { kind: "artist", artist },
    };
  });
}
