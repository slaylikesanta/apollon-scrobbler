/**
 * Composition root for core: builds every service from a set of ports.
 * Apps call this once per request (it is cheap: plain objects, no I/O).
 */
import type { Defer } from "./cache/versioned.ts";
import { AuthService } from "./auth/service.ts";
import { FavouriteService } from "./favourites/service.ts";
import { ImportService } from "./imports/service.ts";
import { InsightsService } from "./insights/service.ts";
import { InstanceService } from "./instance/service.ts";
import { ListenService } from "./listens/service.ts";
import { LostArtistsService } from "./lost/service.ts";
import { ArtistMomentService } from "./moments/service.ts";
import {
  type Cache,
  type Clock,
  type Repositories,
  systemClock,
  type TokenVerifier,
} from "./ports/index.ts";
import { SearchService } from "./search/service.ts";
import { StatsService } from "./stats/service.ts";
import { UserService } from "./users/service.ts";

export interface ServiceOptions {
  clock?: Clock;
  /** Shared cache for expensive reads (stats). */
  cache?: Cache;
  /** Short-lived cache for token lookups. */
  authCache?: Cache;
  /** Users with fewer listens skip the shared stats cache (cheaper to recompute). Default 5000. */
  cacheMinListens?: number;
  /** Free per-isolate cache used for every user, including those below cacheMinListens. */
  localCache?: Cache;
  /**
   * Runs work after the response (a Worker's waitUntil). Given, outdated cached stats are answered at once and
   * recomputed in the background; without it they are recomputed before answering.
   */
  defer?: Defer;
  /** Operator switch (env DISABLE_SIGNUP): sign-up closed whatever the instance setting says. */
  signupForceClosed?: boolean;
}

export interface Services {
  auth: AuthService;
  users: UserService;
  listens: ListenService;
  stats: StatsService;
  imports: ImportService;
  insights: InsightsService;
  favourites: FavouriteService;
  instance: InstanceService;
  search: SearchService;
  lost: LostArtistsService;
  moments: ArtistMomentService;
}

export function createServices(
  repos: Repositories,
  tokens: TokenVerifier,
  options: ServiceOptions = {},
): Services {
  const clock = options.clock ?? systemClock;
  const insights = new InsightsService(
    repos.insights,
    repos.stats,
    clock,
    options.cache,
    options.cacheMinListens,
    options.localCache,
    options.defer,
  );
  const stats = new StatsService(
    repos.stats,
    clock,
    options.cache,
    options.cacheMinListens,
    options.localCache,
    options.defer,
  );
  return {
    auth: new AuthService(repos.users, tokens, options.authCache),
    users: new UserService(repos.users, clock),
    listens: new ListenService(
      repos.listens,
      repos.playingNow,
      clock,
      repos.artists,
      repos.choices,
    ),
    stats,
    imports: new ImportService(repos.imports),
    insights,
    favourites: new FavouriteService(repos.favourites, clock),
    instance: new InstanceService(repos.instance, options.signupForceClosed),
    search: new SearchService(repos.search),
    lost: new LostArtistsService(insights, repos.choices, clock),
    moments: new ArtistMomentService(stats, repos.moments, repos.choices, clock),
  };
}
