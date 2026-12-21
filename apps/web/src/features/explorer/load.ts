import { type AlbumPage, api, type ArtistPage } from "../../api/index.ts";
import { orEmpty } from "../library/index.ts";
import { DEFAULT_PERIOD, type ExplorerSearch } from "./model.ts";

/** Everything one explorer view shows, in parallel: the artists of the period, then the selected artist and album. */
export async function loadExplorer(userName: string, search: ExplorerSearch) {
  const range = search.periode ?? DEFAULT_PERIOD;
  const { artiste, album } = search;
  const [artists, artist, albumPage] = await Promise.all([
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
  ]);
  return { range, artists, artist, album: albumPage };
}

export type ExplorerData = Awaited<ReturnType<typeof loadExplorer>>;
