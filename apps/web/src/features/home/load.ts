import type { Api } from "../../api/index.ts";
import { DEFAULT_PERIOD, type Period } from "../explorer/model.ts";
import { loadFavourites } from "../favourites/data.ts";

/**
 * The home, in parallel: now playing and the last listens, one period's figures and tops, the streak.
 * Each is one indexed API request; the stats are cached by the API.
 */
export async function loadHome(api: Api, owner: string, period: Period, utcOffset: number) {
  const [summary, listens, nowPlaying, favourites, artists, albums, tracks, streaks] =
    await Promise.all([
      api.stats.summary(owner, { range: period, utcOffset }),
      api.listens.list(owner, { limit: 12 }),
      api.listens.nowPlaying(owner),
      loadFavourites(api, owner),
      api.stats.top(owner, "artists", { range: period, limit: 5 }),
      api.stats.top(owner, "releases", { range: period, limit: 6 }),
      api.stats.top(owner, "recordings", { range: period, limit: 10 }),
      api.stats.streaks(owner, { utcOffset }),
    ]);
  return {
    period,
    summary,
    listens: listens.listens,
    nowPlaying: nowPlaying.nowPlaying,
    loved: favourites.loved,
    obsession: favourites.obsession,
    artists: artists.items,
    albums: albums.items,
    tracks: tracks.items,
    streaks,
  };
}

export type HomeData = Awaited<ReturnType<typeof loadHome>>;
export { DEFAULT_PERIOD };
