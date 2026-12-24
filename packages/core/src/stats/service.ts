import type {
  ActivityDay,
  ArtistDetail,
  StatsEntity,
  StatsRange,
  StatsResult,
  Summary,
  TimeWindow,
  User,
} from "@scrobbler/types";
import { ApiError } from "../errors/index.ts";
import type { Cache, Clock, StatsRepository } from "../ports/index.ts";
import { DEFAULT_CACHE_MIN_LISTENS } from "../cache/policy.ts";
import { type Defer, versioned } from "../cache/versioned.ts";
import { parseRange, rangeWindow } from "./range.ts";

const DEFAULT_COUNT = 25;
const MAX_COUNT = 100;
/** An artist's page can list all of their tracks and albums. */
const ARTIST_MAX_COUNT = 1000;
/**
 * Cached results carry the user's data version: a newer one recomputes them (in the background when the app
 * can defer work, see cache/versioned.ts). The TTL bounds how long an unused entry is kept.
 */
const STATS_CACHE_TTL = 7 * 24 * 60 * 60;

export interface StatsParams {
  range?: string | undefined;
  count?: string | undefined;
  offset?: string | undefined;
}

function parseNonNegative(name: string, raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === "") return fallback;
  if (!/^\d+$/.test(raw))
    throw ApiError.badRequest(`Invalid ${name}: must be a non-negative integer.`);
  return Number(raw);
}

/** utcOffset is in minutes, like JavaScript's (but with the sign people expect: Paris in winter = 60). */
function parseUtcOffset(raw: string | undefined): number {
  if (raw === undefined || raw === "") return 0;
  if (!/^-?\d+$/.test(raw) || Number(raw) < -720 || Number(raw) > 840) {
    throw ApiError.badRequest("Invalid utcOffset: minutes between -720 and 840.");
  }
  return Number(raw) * 60;
}

function dayToDate(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

interface Windowed<T> {
  range: StatsRange;
  window: TimeWindow;
  lastUpdated: number;
  data: T;
}

export class StatsService {
  constructor(
    private readonly stats: StatsRepository,
    private readonly clock: Clock,
    private readonly cache?: Cache,
    private readonly cacheMinListens = DEFAULT_CACHE_MIN_LISTENS,
    private readonly localCache?: Cache,
    private readonly defer?: Defer,
  ) {}

  /** The shared cache for large histories (see cache/policy.ts), else the free per-isolate one. */
  private cacheFor(user: User): Cache | undefined {
    return user.listenCount >= this.cacheMinListens ? this.cache : this.localCache;
  }

  async top(user: User, entity: StatsEntity, params: StatsParams): Promise<StatsResult> {
    const range = parseRange(params.range);
    const limit = Math.min(parseNonNegative("count", params.count, DEFAULT_COUNT), MAX_COUNT);
    const offset = parseNonNegative("offset", params.offset, 0);
    const now = this.clock();
    const window = rangeWindow(range, now);

    // Open-ended windows (this_*, all_time) end "now": key on their start only, the data version covers new data.
    const compute = async (): Promise<StatsResult> => ({
      ...(await this.stats.top({ userId: user.id, entity, window, limit, offset })),
      entity,
      range,
      window,
      lastUpdated: now,
    });
    const cache = this.cacheFor(user);
    if (!cache) return compute();
    return versioned({
      cache,
      key: `stats:v7:${user.id}.${user.hiddenVersion}:${entity}:${range}:${window.fromTs}:${limit}:${offset}`,
      version: user.dataVersion,
      ttlSeconds: STATS_CACHE_TTL,
      compute,
      defer: this.defer,
    });
  }

  /**
   * Computes `compute(window)` once per (user, data version, kind, window start). A new data version (any
   * change to the user's listens) recomputes it: see cache/versioned.ts.
   */
  private async windowed<T>(
    user: User,
    kind: string,
    rawRange: string | undefined,
    compute: (window: TimeWindow) => Promise<T>,
    /** Never answer a result computed before the user's last change (a copy that is kept must be exact). */
    exact = false,
  ): Promise<Windowed<T>> {
    const range = parseRange(rawRange);
    const now = this.clock();
    const window = rangeWindow(range, now);
    const run = async (): Promise<Windowed<T>> => ({
      range,
      window,
      lastUpdated: now,
      data: await compute(window),
    });
    const cache = this.cacheFor(user);
    if (!cache) return run();
    const result = await versioned<Windowed<T> | null>({
      cache,
      key: `stats:v7:${user.id}.${user.hiddenVersion}:${kind}:${range}:${window.fromTs}`,
      version: user.dataVersion,
      ttlSeconds: STATS_CACHE_TTL,
      // A not-found result comes back as null, which is not stored: random names must not turn into cache writes.
      compute: async () => {
        const r = await run();
        return r.data === null ? null : r;
      },
      defer: exact ? undefined : this.defer,
    });
    return result ?? { range, window, lastUpdated: now, data: null as T };
  }

  /** Listens per local day, for a chart. Days without listens are included as 0 inside the window. */
  async activity(
    user: User,
    params: { range?: string | undefined; utcOffset?: string | undefined },
  ): Promise<Windowed<ActivityDay[]>> {
    const offset = parseUtcOffset(params.utcOffset);
    return this.windowed(user, `activity:${offset}`, params.range, async (window) => {
      const rows = await this.stats.activity({ userId: user.id, window, utcOffsetSeconds: offset });
      if (rows.length === 0) return [];
      const counts = new Map(rows.map((r) => [r.day, r.listenCount]));
      const first =
        window.fromTs === 0 ? (rows[0]?.day ?? 0) : Math.floor((window.fromTs + offset) / 86_400);
      const last = Math.floor((window.toTs + offset) / 86_400);
      const days: ActivityDay[] = [];
      for (let d = first; d <= last; d++)
        days.push({ date: dayToDate(d), listenCount: counts.get(d) ?? 0 });
      return days;
    });
  }

  async summary(user: User, params: { range?: string | undefined }): Promise<Windowed<Summary>> {
    return this.windowed(user, "summary", params.range, (window) =>
      this.stats.summary(user.id, window),
    );
  }

  async artist(
    user: User,
    artistName: string,
    params: {
      range?: string | undefined;
      count?: string | undefined;
      /** Recompute first when the cached page is older than the user's last change. */
      exact?: boolean;
    },
  ): Promise<Windowed<ArtistDetail>> {
    const limit = Math.min(
      parseNonNegative("count", params.count, DEFAULT_COUNT),
      ARTIST_MAX_COUNT,
    );
    const result = await this.windowed(
      user,
      `artist:${limit}:${artistName}`,
      params.range,
      (window) => this.stats.artist({ userId: user.id, artistName, window, limit }),
      params.exact,
    );
    if (!result.data) throw ApiError.notFound(`No listens of ${artistName} for this range.`);
    return result as Windowed<ArtistDetail>;
  }
}
