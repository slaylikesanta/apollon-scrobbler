import { api } from "../../api/index.ts";
import { utcOffset } from "../../lib/timezone.ts";
import { DEFAULT_PERIOD, type Period } from "../explorer/index.ts";
import { loadFavourites } from "../favourites/index.ts";

/**
 * The home of a profile, in parallel: what is playing and the last listens, the figures and tops of one period,
 * and the streak (with the last 28 days, which can straddle two months).
 */
export async function loadHome(userName: string, period: Period = DEFAULT_PERIOD) {
  const offset = utcOffset();
  const [summary, listens, nowPlaying, favourites, artists, tracks, streaks, lastMonth, thisMonth] =
    await Promise.all([
      api.stats.summary(userName, { range: period, utcOffset: offset }),
      api.listens.list(userName, { limit: 10 }),
      api.listens.nowPlaying(userName),
      loadFavourites(userName),
      api.stats.top(userName, "artists", { range: period, limit: 6 }),
      api.stats.top(userName, "recordings", { range: period, limit: 10 }),
      api.stats.streaks(userName, { utcOffset: offset }),
      api.stats.activity(userName, { range: "month", granularity: "day", utcOffset: offset }),
      api.stats.activity(userName, { range: "this_month", granularity: "day", utcOffset: offset }),
    ]);
  return {
    period,
    summary,
    listens,
    nowPlaying: nowPlaying.nowPlaying,
    favourites,
    artists,
    tracks,
    streaks,
    days: [...(lastMonth.days ?? []), ...(thisMonth.days ?? [])].slice(-28),
  };
}

export type HomeData = Awaited<ReturnType<typeof loadHome>>;
