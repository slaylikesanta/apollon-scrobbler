import type { AlbumPage, Api, ArtistPage, TrackPage } from "../../api/index.ts";
import { orEmpty } from "../../api/or-empty.ts";
import { DEFAULT_PERIOD, DEFAULT_VIEW, type ExplorerSearch, VIEWS } from "./model.ts";

/**
 * Everything one explorer view shows, in parallel: the period's ranking of artists, albums or tracks, or the
 * chosen artist, album and track. An artist, album or track with no listen in the period is empty, not an error.
 */
export async function loadExplorer(
  api: Api,
  userName: string,
  search: ExplorerSearch,
  utcOffset: number,
) {
  const range = search.periode ?? DEFAULT_PERIOD;
  const { artiste, album, titre } = search;
  const view = search.vue ?? DEFAULT_VIEW;
  const artistPage = (r: typeof range, limit: number) =>
    orEmpty<ArtistPage | null>(
      api.library.artist(userName, artiste ?? "", { range: r, limit }),
      () => null,
    );
  const [top, artist, ever, albumPage, track] = await Promise.all([
    artiste ? null : api.stats.top(userName, VIEWS[view], { range, limit: 50 }),
    artiste ? artistPage(range, 30) : null,
    // The artist's page always shows the first and last listens of all time, whatever the period.
    artiste && !album && !titre && range !== "all_time" ? artistPage("all_time", 1) : null,
    artiste && album
      ? orEmpty<AlbumPage | null>(
          api.library.album(userName, artiste, album, { range }),
          () => null,
        )
      : null,
    artiste && titre
      ? orEmpty<TrackPage | null>(
          api.library.track(userName, artiste, titre, {
            range: "all_time",
            utcOffset,
          }),
          () => null,
        )
      : null,
  ]);
  return {
    range,
    view,
    search,
    top: top ?? { items: [], total: 0 },
    artist,
    /** The artist over all time, for their first and last listens. */
    artistEver: ever ?? artist,
    album: albumPage,
    track,
  };
}

export type ExplorerData = Awaited<ReturnType<typeof loadExplorer>>;
