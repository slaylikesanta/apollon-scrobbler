import type { AlbumPage, Api, ArtistPage, TrackPage } from "../../api/index.ts";
import { orEmpty } from "../../api/or-empty.ts";
import { DEFAULT_PERIOD, type ExplorerSearch } from "./model.ts";

/**
 * Everything one explorer view shows, in parallel: the artists of the period, then the chosen artist, album
 * and track. An artist, album or track with no listen in the period is empty, not an error.
 */
export async function loadExplorer(
  api: Api,
  userName: string,
  search: ExplorerSearch,
  utcOffset: number,
) {
  const range = search.periode ?? DEFAULT_PERIOD;
  const { artiste, album, titre } = search;
  const [artists, artist, albumPage, track] = await Promise.all([
    api.stats.top(userName, "artists", { range, limit: 50 }),
    artiste
      ? orEmpty<ArtistPage | null>(
          api.library.artist(userName, artiste, { range, limit: 30 }),
          () => null,
        )
      : null,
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
  return { range, search, artists, artist, album: albumPage, track };
}

export type ExplorerData = Awaited<ReturnType<typeof loadExplorer>>;
