/**
 * Extended statistics for one user. Every result is cached under a key that includes the user's listen
 * count, so new listens make fresh results without explicit invalidation (see StatsService).
 */
import type {
  Discovery,
  EntityKey,
  LostArtist,
  RankedEntity,
  StatsRange,
  TimeWindow,
  User,
} from "@scrobbler/types";
import { ApiError } from "../errors/index.ts";
import type { Cache, Clock, InsightsRepository, StatsRepository } from "../ports/index.ts";
import { DEFAULT_CACHE_MIN_LISTENS } from "../cache/policy.ts";
import { type Defer, versioned } from "../cache/versioned.ts";
import { clientName, platformName } from "../sources/names.ts";
import { parseRange, rangeWindow } from "../stats/range.ts";
import * as p from "./params.ts";
import { assembleWrapped } from "./wrapped.ts";
import { DAY, dayToDate, percentChange, type Raw, weekToDate, YEAR_LISTS } from "./params.ts";

/** How long an unused entry is kept; freshness comes from the data version (cache/versioned.ts). */
const CACHE_TTL = 7 * 24 * 60 * 60;
/** The first year a review covers: no listen is older (LISTEN_LIMITS.minimumTs). */
const FIRST_YEAR = 2002;
/** How many rows of a year's list are computed and cached at once (see yearList). */
const LIST_BLOCK = 500;
const MILESTONES = [
  1, 10, 100, 250, 500, 1000, 2500, 5000, 10_000, 25_000, 50_000, 100_000, 250_000, 500_000,
  1_000_000,
];
const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export type Params = Record<string, Raw>;

interface Ranged {
  range: StatsRange;
  from: number;
  to: number;
}

function previousWindow(w: TimeWindow): TimeWindow {
  const length = w.toTs - w.fromTs + 1;
  return { fromTs: w.fromTs - length, toTs: w.fromTs - 1 };
}

/** A calendar year in local time (`offset` in seconds east of UTC). */
function yearWindow(year: number, offset: number): TimeWindow {
  return {
    fromTs: Date.UTC(year, 0, 1) / 1000 - offset,
    toTs: Date.UTC(year + 1, 0, 1) / 1000 - 1 - offset,
  };
}

function bucketLabel(bucket: "day" | "week" | "month" | "year", key: number | string): string {
  if (bucket === "day") return dayToDate(key as number);
  if (bucket === "week") return weekToDate(key as number);
  return String(key);
}

function requireText(name: string, value: string | undefined): string {
  if (!value || !value.trim()) throw ApiError.badRequest(`${name} is required.`);
  return value;
}

/** Artists shown under each platform of the sources. */
const SOURCE_ARTISTS = 5;

export class InsightsService {
  constructor(
    private readonly insights: InsightsRepository,
    private readonly stats: StatsRepository,
    private readonly clock: Clock,
    private readonly cache?: Cache,
    private readonly cacheMinListens = DEFAULT_CACHE_MIN_LISTENS,
    private readonly localCache?: Cache,
    private readonly defer?: Defer,
  ) {}

  private async cached<T>(
    user: User,
    name: string,
    params: unknown,
    compute: () => Promise<T>,
    /** Set to false for results new listens rarely change (milestones), so they are not recomputed on every listen. */
    byListenCount = true,
  ): Promise<T> {
    // Small histories are cheaper to recompute than to cache (see cache/policy.ts).
    const cache = user.listenCount >= this.cacheMinListens ? this.cache : this.localCache;
    if (!cache) return compute();
    return versioned({
      cache,
      key: `insights:v8:${user.id}.${user.hiddenVersion}:${name}:${JSON.stringify(params)}`,
      version: byListenCount ? user.dataVersion : "any",
      ttlSeconds: CACHE_TTL,
      compute,
      defer: this.defer,
    });
  }

  private ranged(raw: Raw): Ranged & { window: TimeWindow } {
    const range = parseRange(raw);
    const window = rangeWindow(range, this.clock());
    return { range, window, from: window.fromTs, to: window.toTs };
  }

  /** The year of a review: the current one by default. */
  private year(raw: Raw): number {
    const thisYear = new Date(this.clock() * 1000).getUTCFullYear();
    return p.int("year", raw, thisYear, FIRST_YEAR, thisYear);
  }

  private meta({ range, from, to }: Ranged) {
    return { range, from, to, lastUpdated: this.clock() };
  }

  /** 1-3: listens per hour, per weekday, and the weekday x hour heatmap, from a single query. */
  async listeningClock(user: User, q: Params) {
    const r = this.ranged(q.range);
    const offset = p.utcOffset(q.utcOffset);
    return this.cached(user, "clock", [r.from, offset], async () => {
      const rows = await this.insights.histogram({
        userId: user.id,
        window: r.window,
        utcOffsetSeconds: offset,
        bucket: "hour_weekday",
      });
      const heatmap = WEEKDAYS.map(() => Array.from({ length: 24 }, () => 0));
      for (const row of rows) heatmap[row.key as number]![row.hour ?? 0] = row.listenCount;
      const hours = Array.from({ length: 24 }, (_, h) => ({
        hour: h,
        listenCount: heatmap.reduce((n, day) => n + day[h]!, 0),
      }));
      const weekdays = WEEKDAYS.map((name, d) => ({
        weekday: name,
        listenCount: heatmap[d]!.reduce((a, b) => a + b, 0),
      }));
      return { ...this.meta(r), utcOffset: offset / 60, hours, weekdays, heatmap };
    });
  }

  /** 4: listens per week, month or year (per day is StatsService.activity). */
  async activity(user: User, q: Params) {
    const r = this.ranged(q.range);
    const offset = p.utcOffset(q.utcOffset);
    const granularity = p.oneOf(
      "granularity",
      q.granularity,
      ["week", "month", "year"] as const,
      "month",
    );
    return this.cached(user, "activity", [r.from, offset, granularity], async () => {
      const rows = await this.insights.timeline({
        userId: user.id,
        window: r.window,
        utcOffsetSeconds: offset,
        bucket: granularity,
      });
      return {
        ...this.meta(r),
        granularity,
        periods: rows.map((row) => ({
          period: bucketLabel(granularity, row.key),
          listenCount: row.listenCount,
        })),
      };
    });
  }

  /** 5: days in a row with at least one listen: the current streak and the record. */
  async streaks(user: User, q: Params) {
    const offset = p.utcOffset(q.utcOffset);
    return this.cached(user, "streaks", [offset], async () => {
      const days = await this.insights.listeningDays({
        userId: user.id,
        window: { fromTs: 0, toTs: this.clock() },
        utcOffsetSeconds: offset,
      });
      let best = { days: 0, from: 0, to: 0 };
      let start = 0;
      for (let i = 0; i < days.length; i++) {
        if (i > 0 && days[i]! !== days[i - 1]! + 1) start = i;
        const length = i - start + 1;
        if (length > best.days) best = { days: length, from: days[start]!, to: days[i]! };
      }
      const today = Math.floor((this.clock() + offset) / DAY);
      const last = days.at(-1);
      let current = 0;
      // A streak is still alive if the last listening day is today or yesterday.
      if (last !== undefined && today - last <= 1) {
        current = 1;
        for (let i = days.length - 1; i > 0 && days[i]! === days[i - 1]! + 1; i--) current++;
      }
      return {
        utcOffset: offset / 60,
        activeDays: days.length,
        current: { days: current, since: current ? dayToDate(last! - current + 1) : null },
        longest: best.days
          ? { days: best.days, from: dayToDate(best.from), to: dayToDate(best.to) }
          : null,
        lastUpdated: this.clock(),
      };
    });
  }

  /** 6-8 (+ totals): busiest day, total listening time, average per day. */
  async overview(user: User, q: Params) {
    const r = this.ranged(q.range);
    const offset = p.utcOffset(q.utcOffset);
    return this.cached(user, "overview", [r.from, offset], async () => {
      const query = { userId: user.id, window: r.window, utcOffsetSeconds: offset };
      const [summary, days, duration] = await Promise.all([
        this.stats.summary(user.id, r.window),
        this.insights.histogram({ ...query, bucket: "day" }),
        this.insights.duration(query),
      ]);
      const busiest = days.reduce<(typeof days)[number] | null>(
        (best, d) => (!best || d.listenCount > best.listenCount ? d : best),
        null,
      );
      const firstDay =
        r.from === 0 ? (days[0]?.key as number | undefined) : Math.floor((r.from + offset) / DAY);
      const lastDay = Math.floor((r.to + offset) / DAY);
      const spanDays = firstDay === undefined ? 0 : lastDay - firstDay + 1;
      return {
        ...this.meta(r),
        ...summary,
        activeDays: days.length,
        averagePerDay: spanDays ? Math.round((summary.listenCount / spanDays) * 10) / 10 : 0,
        averagePerActiveDay: days.length
          ? Math.round((summary.listenCount / days.length) * 10) / 10
          : 0,
        busiestDay: busiest
          ? { date: dayToDate(busiest.key as number), listenCount: busiest.listenCount }
          : null,
        listeningTime: {
          totalMs: duration.totalMs,
          // Clients do not always send a duration: listens without one are estimated (see the
          // repository's duration); this says how many of the total were measured.
          listensWithDuration: duration.listensWithDuration,
        },
      };
    });
  }

  /** 9-10: artists and tracks heard for the very first time during the range. */
  async discoveries(user: User, q: Params) {
    const r = this.ranged(q.range);
    const n = p.limit(q.limit);
    return this.cached(user, "discoveries", [r.from, n], async () => {
      const query = { userId: user.id, window: r.window, utcOffsetSeconds: 0, limit: n };
      const [artists, tracks] = await Promise.all([
        this.insights.discoveries({ ...query, entity: "artists" }),
        this.insights.discoveries({ ...query, entity: "recordings" }),
      ]);
      return { ...this.meta(r), artists, tracks };
    });
  }

  /** 12: favourites not played for a while. */
  async forgotten(user: User, q: Params) {
    const months = p.int("months", q.months, 6, 1, 120);
    const minListens = p.int("minListens", q.minListens, 10, 1, 100_000);
    const entity = p.entity(q.entity);
    const n = p.limit(q.limit);
    const before = this.clock() - months * 30 * DAY;
    return this.cached(user, "forgotten", [months, minListens, entity, n], async () => ({
      months,
      minListens,
      entity,
      items: await this.insights.forgotten({
        userId: user.id,
        entity,
        before,
        minListens,
        limit: n,
      }),
      lastUpdated: this.clock(),
    }));
  }

  /** Artists not played for `years` years (whole days, UTC), most played first: see lost/service.ts. */
  async lostArtists(user: User, years: number, minListens: number): Promise<LostArtist[]> {
    const day = new Date(this.clock() * 1000);
    day.setUTCHours(0, 0, 0, 0);
    day.setUTCFullYear(day.getUTCFullYear() - years);
    const before = day.getTime() / 1000;
    return this.cached(user, "lost", [before, minListens], () =>
      this.insights.lostArtists({ userId: user.id, before, minListens }),
    );
  }

  /** 13: tracks played more in the last 7 days than in the 7 before. */
  async onRepeat(user: User, q: Params) {
    const n = p.limit(q.limit, 10);
    const now = this.clock();
    const current = { fromTs: now - 7 * DAY + 1, toTs: now };
    return this.cached(user, "on-repeat", [Math.floor(now / 3600), n], async () => ({
      from: current.fromTs,
      to: current.toTs,
      items: (
        await this.insights.compare({
          userId: user.id,
          entity: "recordings",
          current,
          previous: previousWindow(current),
          limit: n,
          order: "current",
        })
      ).filter((t) => t.current >= 2 && t.change > 0),
      lastUpdated: now,
    }));
  }

  /** 14: what goes up and down compared with the previous period of the same length. */
  async trends(user: User, q: Params) {
    const r = this.ranged(q.range ?? "this_month");
    if (r.range === "all_time")
      throw ApiError.badRequest("Trends need a bounded range, not all_time.");
    const entity = p.entity(q.entity);
    const n = p.limit(q.limit, 10);
    const previous = previousWindow(r.window);
    return this.cached(user, "trends", [r.from, entity, n], async () => {
      const base = { userId: user.id, entity, current: r.window, previous, limit: n };
      const [rising, falling] = await Promise.all([
        this.insights.compare({ ...base, order: "rising" }),
        this.insights.compare({ ...base, order: "falling" }),
      ]);
      return {
        ...this.meta(r),
        previous: { from: previous.fromTs, to: previous.toTs },
        entity,
        rising: rising.filter((t) => t.change > 0),
        falling: falling.filter((t) => t.change < 0),
      };
    });
  }

  /** 15: this period vs the previous one, with % changes. */
  async compare(user: User, q: Params) {
    const r = this.ranged(q.range ?? "this_month");
    if (r.range === "all_time")
      throw ApiError.badRequest("Comparison needs a bounded range, not all_time.");
    const previous = previousWindow(r.window);
    return this.cached(user, "compare", [r.from], async () => {
      const [now, before] = await Promise.all([
        this.stats.summary(user.id, r.window),
        this.stats.summary(user.id, previous),
      ]);
      const keys = ["listenCount", "artistCount", "recordingCount", "releaseCount"] as const;
      return {
        ...this.meta(r),
        previous: { from: previous.fromTs, to: previous.toTs },
        current: now,
        before,
        changePercent: Object.fromEntries(keys.map((k) => [k, percentChange(now[k], before[k])])),
      };
    });
  }

  /** 16: tracks played exactly once. */
  async oneShots(user: User, q: Params) {
    const r = this.ranged(q.range);
    const n = p.limit(q.limit);
    return this.cached(user, "one-shots", [r.from, n], async () => ({
      ...this.meta(r),
      ...(await this.insights.oneShots({
        userId: user.id,
        window: r.window,
        utcOffsetSeconds: 0,
        limit: n,
      })),
    }));
  }

  /** 17: an album page: totals and how each of its tracks was played. */
  async album(user: User, artistName: string, releaseName: string, q: Params) {
    const r = this.ranged(q.range);
    const key: EntityKey = {
      artistName: requireText("artist", artistName),
      releaseName: requireText("album", releaseName),
    };
    const result = await this.cached(user, "album", [r.from, key], async () => {
      const query = { userId: user.id, window: r.window, utcOffsetSeconds: 0, key };
      const [detail, tracks] = await Promise.all([
        this.insights.entity(query),
        this.insights.albumTracks(query),
      ]);
      return detail
        ? { ...this.meta(r), artist: artistName, ...detail, album: releaseName, tracks }
        : null;
    });
    if (!result)
      throw ApiError.notFound(`No listens of ${releaseName} by ${artistName} for this range.`);
    return result;
  }

  /** 18 (+11): a track page: totals, first and last listen, plays per month, or per day when asked. */
  async track(user: User, artistName: string, trackName: string, q: Params) {
    const r = this.ranged(q.range);
    const offset = p.utcOffset(q.utcOffset);
    const key: EntityKey = {
      artistName: requireText("artist", artistName),
      trackName: requireText("track", trackName),
    };
    const granularity = p.oneOf("granularity", q.granularity, ["day", "month"] as const, "month");
    const result = await this.cached(
      user,
      "track",
      [r.from, offset, granularity, key],
      async () => {
        const query = { userId: user.id, window: r.window, utcOffsetSeconds: offset, key };
        const [detail, months, days] = await Promise.all([
          this.insights.entity(query),
          this.insights.timeline({ ...query, bucket: "month" }),
          granularity === "day" ? this.insights.timeline({ ...query, bucket: "day" }) : [],
        ]);
        return detail
          ? {
              ...this.meta(r),
              artist: artistName,
              track: trackName,
              ...detail,
              byMonth: months.map((m) => ({ period: String(m.key), listenCount: m.listenCount })),
              byDay: days.map((d) => ({
                period: bucketLabel("day", d.key),
                listenCount: d.listenCount,
              })),
            }
          : null;
      },
    );
    if (!result)
      throw ApiError.notFound(`No listens of ${trackName} by ${artistName} for this range.`);
    return result;
  }

  /** 19: how much an artist was played, month by month (or week / year). */
  async artistTimeline(user: User, artistName: string, q: Params) {
    const r = this.ranged(q.range);
    const offset = p.utcOffset(q.utcOffset);
    const granularity = p.oneOf(
      "granularity",
      q.granularity,
      ["week", "month", "year"] as const,
      "month",
    );
    const key: EntityKey = { artistName: requireText("artist", artistName) };
    const periods = await this.cached(
      user,
      "artist-timeline",
      [r.from, offset, granularity, key],
      async () =>
        (
          await this.insights.timeline({
            userId: user.id,
            window: r.window,
            utcOffsetSeconds: offset,
            key,
            bucket: granularity,
          })
        ).map((row) => ({
          period: bucketLabel(granularity, row.key),
          listenCount: row.listenCount,
        })),
    );
    if (periods.length === 0)
      throw ApiError.notFound(`No listens of ${artistName} for this range.`);
    return { ...this.meta(r), artist: artistName, granularity, periods };
  }

  /** 20: the top N of each month (or week / year), for an animated ranking. */
  async chart(user: User, q: Params) {
    const r = this.ranged(q.range);
    const offset = p.utcOffset(q.utcOffset);
    const entity = p.entity(q.entity);
    const granularity = p.oneOf(
      "granularity",
      q.granularity,
      ["week", "month", "year"] as const,
      "month",
    );
    const n = p.limit(q.limit, 10);
    return this.cached(user, "chart", [r.from, offset, entity, granularity, n], async () => {
      const rows = await this.insights.chart({
        userId: user.id,
        window: r.window,
        utcOffsetSeconds: offset,
        entity,
        bucket: granularity,
        limit: n,
      });
      const periods = new Map<string, typeof rows>();
      for (const row of rows) {
        const label = bucketLabel(
          granularity,
          granularity === "week" ? Number(row.period) : row.period,
        );
        periods.set(label, [...(periods.get(label) ?? []), { ...row, period: label }]);
      }
      return {
        ...this.meta(r),
        entity,
        granularity,
        periods: [...periods].map(([period, items]) => ({ period, items })),
      };
    });
  }

  /** 21: how varied the listening is. */
  async diversity(user: User, q: Params) {
    const r = this.ranged(q.range);
    return this.cached(user, "diversity", [r.from], async () => {
      const d = await this.insights.diversity({
        userId: user.id,
        window: r.window,
        utcOffsetSeconds: 0,
      });
      const share = (n: number) =>
        d.listenCount ? Math.round((n / d.listenCount) * 1000) / 10 : 0;
      return {
        ...this.meta(r),
        ...d,
        // Percentages of all listens in the range.
        // A joint listen counts for each of its artists, so the top 10 can add up to more than all
        // listens: capped at 100 %.
        top10ArtistShare: Math.min(100, share(d.top10ArtistListens)),
        topArtistShare: share(d.topArtistListens),
        uniqueArtistRatio: share(d.artistCount),
      };
    });
  }

  /** 22: listening sessions, cut after `gapMinutes` of silence. */
  /** Albums played through in one go ("D'une traite"): see InsightsRepository.albumRuns. */
  async albumSessions(user: User, q: Params) {
    const r = this.ranged(q.range);
    const gapMinutes = p.int("gapMinutes", q.gapMinutes, 30, 5, 24 * 60);
    const minTracks = p.int("minTracks", q.minTracks, 5, 2, 100);
    const n = p.limit(q.limit, 10);
    return this.cached(user, "album-sessions", [r.from, gapMinutes, minTracks, n], async () => ({
      ...this.meta(r),
      gapMinutes,
      minTracks,
      ...(await this.insights.albumRuns({
        userId: user.id,
        window: r.window,
        utcOffsetSeconds: 0,
        gapSeconds: gapMinutes * 60,
        minTracks,
        limit: n,
      })),
    }));
  }

  async sessions(user: User, q: Params) {
    const r = this.ranged(q.range);
    const gapMinutes = p.int("gapMinutes", q.gapMinutes, 30, 5, 24 * 60);
    return this.cached(user, "sessions", [r.from, gapMinutes], async () => ({
      ...this.meta(r),
      gapMinutes,
      ...(await this.insights.sessions({
        userId: user.id,
        window: r.window,
        utcOffsetSeconds: 0,
        gapSeconds: gapMinutes * 60,
      })),
    }));
  }

  /** 23: tracks played back to back. */
  async repeats(user: User, q: Params) {
    const r = this.ranged(q.range);
    const n = p.limit(q.limit, 10);
    return this.cached(user, "repeats", [r.from, n], async () => ({
      ...this.meta(r),
      items: await this.insights.repeats({
        userId: user.id,
        window: r.window,
        utcOffsetSeconds: 0,
        limit: n,
      }),
    }));
  }

  /** 24: a year in review (see wrapped.ts), with the year before for comparison. */
  async wrapped(user: User, q: Params) {
    const offset = p.utcOffset(q.utcOffset);
    const year = this.year(q.year);
    const window = yearWindow(year, offset);
    const before = yearWindow(year - 1, offset);
    return this.cached(user, "wrapped:v2", [year, offset], async () => {
      const query = { userId: user.id, window, utcOffsetSeconds: offset };
      const ranking = (entity: "artists" | "recordings" | "releases") =>
        this.insights.ranking({ ...query, entity, limit: 10 });
      const [
        firstListenedAt,
        summary,
        duration,
        days,
        months,
        clock,
        monthTopArtists,
        artists,
        tracks,
        albums,
        newArtists,
        newTracks,
        sessions,
        previousSummary,
        previousDuration,
      ] = await Promise.all([
        this.insights.firstListenedAt(user.id),
        this.stats.summary(user.id, window),
        this.insights.duration(query),
        this.insights.histogram({ ...query, bucket: "day" }),
        this.insights.timeline({ ...query, bucket: "month" }),
        this.insights.histogram({ ...query, bucket: "hour_weekday" }),
        this.insights.chart({ ...query, entity: "artists", bucket: "month", limit: 1 }),
        ranking("artists"),
        ranking("recordings"),
        ranking("releases"),
        this.insights.discoveries({ ...query, entity: "artists", limit: 5 }),
        this.insights.discoveries({ ...query, entity: "recordings", limit: 5 }),
        this.insights.sessions({ ...query, gapSeconds: 30 * 60 }),
        this.stats.summary(user.id, before),
        this.insights.duration({ ...query, window: before }),
      ]);
      return {
        ...assembleWrapped({
          year,
          offset,
          window,
          now: this.clock(),
          firstListenedAt,
          summary,
          durationMs: duration.totalMs,
          days,
          months,
          clock,
          monthTopArtists,
          artists,
          tracks,
          albums,
          newArtists,
          newTracks,
          sessions,
          previous: { summary: previousSummary, durationMs: previousDuration.totalMs },
        }),
        lastUpdated: this.clock(),
      };
    });
  }

  /**
   * Where the window's listens were played (platforms) and what sent them (clients), most listens first, and the
   * platforms year by year. Each platform comes with its most listened artists (hidden ones left out). Listens that say nothing of their origin count under null.
   */
  async sources(user: User, q: Params) {
    const r = this.ranged(q.range);
    const offset = p.utcOffset(q.utcOffset);
    const add = (counts: Map<string | null, number>, key: string | null, n: number) =>
      counts.set(key, (counts.get(key) ?? 0) + n);
    // "sources-3": the answers cached before platforms had their artists are not read again.
    return this.cached(user, "sources-3", [r.from, offset], async () => {
      const { counts: rows, artists } = await this.insights.sources({
        userId: user.id,
        window: r.window,
        utcOffsetSeconds: offset,
        // A platform written several ways has one list per spelling: enough of each to rank their sum.
        artists: SOURCE_ARTISTS * 6,
      });
      const perPlatform = new Map<string | null, Map<string | null, number>>();
      for (const a of artists) {
        const platform = platformName(a.service, a.serviceName, a.player);
        if (!perPlatform.has(platform)) perPlatform.set(platform, new Map());
        add(perPlatform.get(platform)!, a.artistName, a.listenCount);
      }
      const ranked = <K extends string>(counts: Map<string | null, number>, field: K) =>
        [...counts]
          // Most listens first; at equal counts by name, the listens that name nothing last.
          .sort(
            (a, b) =>
              b[1] - a[1] ||
              Number(a[0] === null) - Number(b[0] === null) ||
              String(a[0]).localeCompare(String(b[0])),
          )
          .map(([name, listenCount]) => ({ [field]: name, listenCount })) as ({
          [key in K]: string | null;
        } & { listenCount: number })[];
      const platforms = new Map<string | null, number>();
      const clients = new Map<string | null, number>();
      const years = new Map<string, Map<string | null, number>>();
      let total = 0;
      for (const row of rows) {
        const platform = platformName(row.service, row.serviceName, row.player);
        total += row.listenCount;
        add(platforms, platform, row.listenCount);
        add(clients, clientName(row.client), row.listenCount);
        if (!years.has(row.year)) years.set(row.year, new Map());
        add(years.get(row.year)!, platform, row.listenCount);
      }
      return {
        ...this.meta(r),
        utcOffset: offset / 60,
        total,
        platforms: ranked(platforms, "platform").map((row) => ({
          ...row,
          artists: ranked(perPlatform.get(row.platform) ?? new Map(), "artist")
            .slice(0, SOURCE_ARTISTS)
            .map((x) => ({ artist: x.artist ?? "", listenCount: x.listenCount })),
        })),
        clients: ranked(clients, "client"),
        years: [...years].map(([year, counts]) => ({
          year: Number(year),
          listenCount: [...counts.values()].reduce((a, b) => a + b, 0),
          platforms: ranked(counts, "platform"),
        })),
      };
    });
  }

  /** The local years with listens, newest first: the years that have a review. */
  async years(user: User, q: Params) {
    const offset = p.utcOffset(q.utcOffset);
    return this.cached(user, "years", [offset], async () => {
      const years = await this.insights.listeningYears({
        userId: user.id,
        utcOffsetSeconds: offset,
      });
      const thisYear = this.year(undefined);
      return {
        utcOffset: offset / 60,
        years: years.filter((y) => y >= FIRST_YEAR && y <= thisYear).reverse(),
        lastUpdated: this.clock(),
      };
    });
  }

  /**
   * One full list of a year in review, page by page, in the review's order. The query costs the same for
   * 50 rows as for 500 (it groups the whole year, or the whole history for new tracks), so blocks of
   * `LIST_BLOCK` are computed and cached, and pages are cut from them.
   */
  async yearList(user: User, rawList: string, q: Params) {
    const list = YEAR_LISTS.find((l) => l === rawList);
    if (!list) throw ApiError.notFound(`Unknown list: ${rawList}. Use ${YEAR_LISTS.join(", ")}.`);
    const utcOffset = p.utcOffset(q.utcOffset);
    const year = this.year(q.year);
    const limit = p.limit(q.limit, 50);
    const offset = p.offset(q.offset);
    const window = yearWindow(year, utcOffset);
    const block = (n: number) =>
      this.cached(user, "year-list", [year, utcOffset, list, n], async () => {
        const query = {
          userId: user.id,
          window,
          utcOffsetSeconds: utcOffset,
          limit: LIST_BLOCK,
          offset: n * LIST_BLOCK,
        };
        const result: { total: number; items: (RankedEntity | Discovery)[] } =
          list === "new-artists"
            ? await this.insights.discoveries({ ...query, entity: "artists" })
            : list === "new-recordings"
              ? await this.insights.discoveries({ ...query, entity: "recordings" })
              : await this.insights.ranking({ ...query, entity: list });
        return { ...result, lastUpdated: this.clock() };
      });
    // The first block knows the total, so an offset past the end reads (and caches) nothing more.
    const first = await block(0);
    const end = Math.min(offset + limit, first.total);
    const items: (RankedEntity | Discovery)[] = [];
    for (let n = Math.floor(offset / LIST_BLOCK); n * LIST_BLOCK < end; n++) {
      const rows = n === 0 ? first.items : (await block(n)).items;
      items.push(...rows.slice(Math.max(0, offset - n * LIST_BLOCK), end - n * LIST_BLOCK));
    }
    return {
      year,
      list,
      utcOffset: utcOffset / 60,
      from: window.fromTs,
      to: window.toTs,
      total: first.total,
      limit,
      offset,
      items,
      lastUpdated: first.lastUpdated,
    };
  }

  /** 25: the 1st, 100th, 1000th... listen. */
  async milestones(user: User) {
    const ns = MILESTONES.filter((n) => n <= user.listenCount);
    // Keyed on the milestones reached rather than the exact count: the 1000th listen stays the 1000th
    // as new listens arrive (only importing older history moves it, and the TTL bounds that).
    const items = await this.cached(
      user,
      "milestones",
      ns,
      () => this.insights.milestones({ userId: user.id, ns }),
      false,
    );
    return {
      listenCount: user.listenCount,
      next: MILESTONES.find((n) => n > user.listenCount) ?? null,
      items,
      lastUpdated: this.clock(),
    };
  }

  /** 26: what was played on this calendar day in previous years. */
  async onThisDay(user: User, q: Params) {
    const offset = p.utcOffset(q.utcOffset);
    const n = p.limit(q.limit, 5);
    const today = new Date((this.clock() + offset) * 1000);
    const date = q.date ?? today.toISOString().slice(0, 10);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!m) throw ApiError.badRequest("Invalid date: use YYYY-MM-DD.");
    const [year, month, dayOfMonth] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
    return this.cached(user, "on-this-day", [date, offset, n], async () => {
      const first = (await this.stats.summary(user.id, { fromTs: 0, toTs: this.clock() }))
        .firstListenedAt;
      const firstYear = first === null ? year : new Date((first + offset) * 1000).getUTCFullYear();
      const years: number[] = [];
      // At most 30 years back keeps this to one batch.
      for (let y = year - 1; y >= Math.max(firstYear, year - 30); y--) years.push(y);
      const windows = years.map((y) => {
        const start = Date.UTC(y, month, dayOfMonth) / 1000 - offset;
        return { fromTs: start, toTs: start + DAY - 1 };
      });
      const results = windows.length
        ? await this.insights.topInWindows({ userId: user.id, windows, limit: n })
        : [];
      return {
        date,
        utcOffset: offset / 60,
        years: years
          .map((y, i) => ({
            year: y,
            yearsAgo: year - y,
            listenCount: results[i]?.listenCount ?? 0,
            tracks: results[i]?.items ?? [],
          }))
          .filter((y) => y.listenCount > 0),
        lastUpdated: this.clock(),
      };
    });
  }
}
