/** The full lists behind the retrospective ("Voir tout"): their titles and rows (no I/O, no UI). */
import type { YearList } from "../../api/index.ts";
import { formatCount, formatDate, formatPlays } from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import type { Item } from "../../ui/kit/items.ts";
import type { Period } from "../explorer/model.ts";
import { explorerPath, type YearListSlug } from "../paths/index.ts";
import { minutesOrPlays } from "./model.ts";

/** Rows loaded at a time. */
export const LIST_PAGE = 50;

export function listTitle(list: YearListSlug): string {
  switch (list) {
    case "artists":
      return m.top_artists();
    case "tracks":
      return m.top_tracks();
    case "albums":
      return m.top_albums();
    case "new-artists":
      return m.retro_new_artists();
    case "new-tracks":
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

/**
 * Rows of the list. The figure at the end is the one that orders it: the listening time in a list ranked by
 * time (the listens then go under the title), else the listens (with the discovery date under the title,
 * for discoveries).
 */
export function listItems(rows: Rows, periode: Period): Item[] {
  // Discoveries are ordered by their date, whatever durations they carry.
  const timed = isTimed(rows) && !rows.some((r) => r.firstListenedAt);
  return rows.map((r) => {
    const artist = r.artistName;
    const listens = formatPlays(r.listenCount);
    const row = timed
      ? { detail: minutesOrPlays(r.listeningTimeMs ?? 0, r.listenCount), extra: listens }
      : {
          detail: listens,
          extra: r.firstListenedAt ? m.retro_found_on({ date: formatDate(r.firstListenedAt) }) : "",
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
