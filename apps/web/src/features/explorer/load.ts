import type { AlbumPage, Api, ArtistPage, TrackPage } from "../../api/index.ts";
import { orEmpty } from "../../api/or-empty.ts";
import type { AlbumSheet, ReleaseTypes } from "../../edge/album-sheet.ts";
import { pageArtist } from "../paths/index.ts";
import { type AlbumInfo, albumInfo } from "./album.ts";
import { DEFAULT_PERIOD, DEFAULT_VIEW, type ExplorerSearch, isDaily, VIEWS } from "./model.ts";

/** The longest an artist's page waits for the types of their releases, asked along with the rest. */
const TYPES_WAIT_MS = 1500;

/**
 * Everything one explorer view shows, in parallel: the period's ranking of artists, albums or tracks, where its
 * listens come from, or the chosen artist, album and track. An artist, album or track with no listen in the period is empty, not an error:
 * it is then loaded over all time, so its page still says what it is. The years listened are the picker's.
 */
export async function loadExplorer(
  api: Api,
  userName: string,
  search: ExplorerSearch,
  utcOffset: number,
  /** What the catalogue knows (App.Locals). */
  catalogue: {
    albumSheet: (artist: string, album: string) => Promise<AlbumSheet | null>;
    releaseTypes: (artist: string) => Promise<ReleaseTypes | null>;
  },
) {
  const range = search.periode ?? DEFAULT_PERIOD;
  const { artiste, album, titre } = search;
  const view = search.vue ?? DEFAULT_VIEW;
  const artistPage = (r: typeof range, limit: number) =>
    orEmpty<ArtistPage | null>(
      api.library.artist(userName, artiste ?? "", { range: r, limit }),
      () => null,
    );
  const trackPage = (r: typeof range) =>
    orEmpty<TrackPage | null>(
      api.library.track(userName, artiste ?? "", titre ?? "", {
        range: r,
        utcOffset,
        // A week or a month is read day by day.
        granularity: isDaily(r) ? "day" : "month",
      }),
      () => null,
    );
  const albumOver = (r: typeof range) =>
    orEmpty<AlbumPage | null>(
      api.library.album(userName, artiste ?? "", album ?? "", { range: r }),
      () => null,
    );
  const [top, sources, artist, ever, albumPage, track, trackEver, years, moments, types] =
    await Promise.all([
      artiste || view === "sources"
        ? null
        : api.stats.top(userName, VIEWS[view], { range, limit: 50 }),
      !artiste && view === "sources" ? api.stats.sources(userName, { range, utcOffset }) : null,
      artiste ? artistPage(range, 30) : null,
      // The artist's page always shows the first and last listens of all time, whatever the period.
      artiste && !album && !titre && range !== "all_time" ? artistPage("all_time", 1) : null,
      artiste && album ? albumOver(range) : null,
      artiste && titre ? trackPage(range) : null,
      // Like the artist's: the track's first and last listens are those of all time.
      artiste && titre && range !== "all_time" ? trackPage("all_time") : null,
      orEmpty(api.stats.years(userName, { utcOffset }), () => ({ years: [] as number[] })),
      // How many moments the artist's page links to. The page never fails because of them.
      artiste && !album && !titre
        ? api.moments.list(userName, artiste).then(
            (r) => r.moments.length,
            () => 0,
          )
        : 0,
      // The artist's releases by type. Late, they are sorted by what was heard, and right on the next visit.
      artiste && !album && !titre
        ? Promise.race([
            catalogue.releaseTypes(artiste),
            new Promise<null>((resolve) => setTimeout(() => resolve(null), TYPES_WAIT_MS)),
          ])
        : null,
    ]);
  // Only an album with no listen in the period costs a second request.
  const albumEver =
    artiste && album && !albumPage && range !== "all_time"
      ? await albumOver("all_time")
      : albumPage;
  /** Only albums of the library are looked up, and an answer that fails is no facts, never an error. */
  const infoOf = async (al: AlbumPage): Promise<AlbumInfo | null> => {
    try {
      const [sheet, all] = await Promise.all([
        catalogue.albumSheet(pageArtist(al.credit), al.album),
        artistPage("all_time", 1000),
      ]);
      if (!sheet) return null;
      const heard = [
        ...(all?.topTracks ?? []).map((t) => t.track),
        ...al.tracks.map((t) => t.trackName),
      ];
      return albumInfo(sheet, heard);
    } catch {
      return null;
    }
  };
  return {
    range,
    view,
    search,
    utcOffset,
    /** The years with listens, for the period picker. */
    years: years.years,
    top: top ?? { items: [], total: 0 },
    sources,
    artist,
    /** The artist over all time, for their first and last listens. */
    artistEver: ever ?? artist,
    /** The artist's frozen moments, counted. */
    artistMoments: moments,
    /** The type of each of the artist's releases. */
    releaseTypes: types ?? {},
    album: albumPage,
    /** The album over all time, for its page when the period has no listen of it. */
    albumEver,
    /** The album's facts and progress: not awaited, the page shows before the catalogue answers. */
    albumInfo: albumEver ? infoOf(albumEver) : null,
    track,
    /** The track over all time, for its first and last listens. */
    trackEver: trackEver ?? track,
  };
}

export type ExplorerData = Awaited<ReturnType<typeof loadExplorer>>;
