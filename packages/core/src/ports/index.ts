/**
 * Ports: the only way core talks to the outside world.
 * A storage adapter (D1, Postgres, SQLite...) implements `Repositories`;
 * an identity provider (Better Auth) implements `TokenVerifier`;
 * a cache adapter (KV, memory...) implements `Cache`.
 */
import type {
  ActivityQuery,
  ArtistChoice,
  ArtistMoment,
  NewArtistMoment,
  LostArtist,
  AlbumRun,
  AlbumTrack,
  Bucket,
  BucketCount,
  SourceArtist,
  SourceCount,
  ChartEntry,
  Discovery,
  Diversity,
  EntityCount,
  EntityDetail,
  EntityKey,
  FavouriteTrack,
  ObsessionPeriod,
  SearchResults,
  Forgotten,
  InsightEntity,
  InsightQuery,
  Milestone,
  RankedEntity,
  Repeat,
  SessionStats,
  Trend,
  ArtistDetail,
  ArtistQuery,
  ListenPage,
  ListenQuery,
  NewListen,
  PlayingNow,
  Summary,
  TimeWindow,
  TopQuery,
  TopResult,
  User,
  UserId,
} from "@scrobbler/types";

/**
 * Scrobbler profiles. Each one belongs to exactly one account of the identity provider (`authUserId`);
 * accounts, sessions and tokens themselves live with the identity provider, not here.
 */
export interface UserRepository {
  findByName(name: string): Promise<User | null>;
  findByAuthId(authUserId: string): Promise<User | null>;
  /** Returns null when the name or the account is already taken (names are case-insensitive). */
  create(authUserId: string, name: string, createdAt: number): Promise<User | null>;
  setPrivate(userId: UserId, isPrivate: boolean): Promise<User | null>;
  setAccent(userId: UserId, accent: string | null): Promise<User | null>;
}

/** Checks a raw ListenBrainz-style user token and returns the identity provider's account id. */
export interface TokenVerifier {
  verify(rawToken: string): Promise<string | null>;
}

export interface ListenRepository {
  /** Inserts listens, ignoring duplicates. Returns how many rows were actually inserted. */
  insertMany(userId: UserId, listens: NewListen[], insertedAt: number): Promise<number>;
  page(query: ListenQuery): Promise<ListenPage>;
  /** Returns true when a listen was deleted. */
  delete(userId: UserId, listenedAt: number, recordingMsid: string): Promise<boolean>;
}

export interface PlayingNowRepository {
  set(entry: PlayingNow): Promise<void>;
  /** Returns the entry only if it has not expired at `now`. */
  get(userId: UserId, now: number): Promise<PlayingNow | null>;
}

export interface ImportRepository {
  getLatest(userId: UserId, service: string): Promise<number>;
  setLatest(userId: UserId, service: string, ts: number): Promise<void>;
}

export interface StatsRepository {
  top(query: TopQuery): Promise<TopResult>;
  /** Listen counts per local day; `day` = days since 1970-01-01 after applying the offset. Days without listens are omitted. */
  activity(query: ActivityQuery): Promise<{ day: number; listenCount: number }[]>;
  summary(userId: UserId, window: TimeWindow): Promise<Summary>;
  /** Null when the user has no listen of this artist in the window. */
  artist(query: ArtistQuery): Promise<ArtistDetail | null>;
}

/** Extended statistics. Each method is one D1 round trip at most; results are cached by core. */
export interface InsightsRepository {
  /** Local years with at least one listen, ascending. One index seek per year, whatever the history's size. */
  listeningYears(query: { userId: UserId; utcOffsetSeconds: number }): Promise<number[]>;
  /** Listen counts per time bucket, buckets without listens omitted, sorted by key. */
  histogram(query: InsightQuery & { bucket: Bucket }): Promise<BucketCount[]>;
  /**
   * Listens of the window per local year and per origin as clients wrote it (platform, player, sender), and the
   * `artists` most listened artists of each platform as written, hidden artists left out. One round trip.
   */
  sources(
    query: InsightQuery & { artists: number },
  ): Promise<{ counts: SourceCount[]; artists: SourceArtist[] }>;
  /** Distinct local days (days since 1970) with at least one listen, ascending. */
  listeningDays(query: InsightQuery): Promise<number[]>;
  /** Sum of `duration_ms` sent by clients, and how many listens carried one. */
  duration(query: InsightQuery): Promise<{ totalMs: number; listensWithDuration: number }>;
  /** The time of the user's very first listen, or null without listens. */
  firstListenedAt(userId: UserId): Promise<number | null>;
  /**
   * The most listened entities of the window by reported listening time (then by listens, which alone
   * decide when no client reported durations), with both figures. `total` counts every entity of the window
   * (0 when `offset` is past the last one).
   */
  ranking(
    query: InsightQuery & { entity: InsightEntity; limit: number; offset?: number },
  ): Promise<{ total: number; items: RankedEntity[] }>;
  /**
   * Entities whose very first listen (over all time) falls in the window; counts are listens in the window.
   * `total` counts them all (0 when `offset` is past the last one).
   */
  discoveries(
    query: InsightQuery & { entity: InsightEntity; limit: number; offset?: number },
  ): Promise<{ total: number; items: Discovery[] }>;
  /** Entities with at least `minListens` listens whose last listen is before `before`, most played first. */
  forgotten(query: {
    userId: UserId;
    entity: InsightEntity;
    before: number;
    minListens: number;
    limit: number;
  }): Promise<Forgotten[]>;
  /**
   * Artists with at least `minListens` listens, the last one before `before`, most played first, with the first and
   * last tracks heard from them. Joint credits count, hidden artists are left out.
   */
  lostArtists(query: { userId: UserId; before: number; minListens: number }): Promise<LostArtist[]>;
  /** Counts in `current` vs `previous`, for entities played in either. */
  compare(query: {
    userId: UserId;
    entity: InsightEntity;
    current: TimeWindow;
    previous: TimeWindow;
    limit: number;
    order: "rising" | "falling" | "current";
  }): Promise<Trend[]>;
  /** Tracks played exactly once in the window. */
  oneShots(
    query: InsightQuery & { limit: number },
  ): Promise<{ total: number; items: EntityCount[] }>;
  /** Totals for one artist, track or album; null when never played in the window. */
  entity(query: InsightQuery & { key: EntityKey }): Promise<EntityDetail | null>;
  albumTracks(query: InsightQuery & { key: EntityKey }): Promise<AlbumTrack[]>;
  /** Listen counts of one artist / track / album (or all listens without `key`) per day, week, month or year. */
  timeline(
    query: InsightQuery & { key?: EntityKey; bucket: "day" | "week" | "month" | "year" },
  ): Promise<BucketCount[]>;
  /** Top `limit` entities of each period. */
  chart(
    query: InsightQuery & {
      entity: InsightEntity;
      bucket: "week" | "month" | "year";
      limit: number;
    },
  ): Promise<ChartEntry[]>;
  diversity(query: InsightQuery): Promise<Diversity>;
  /** A session ends after `gapSeconds` without a listen. */
  sessions(query: InsightQuery & { gapSeconds: number }): Promise<SessionStats>;
  /**
   * Albums played through: runs of consecutive listens of one album (no other album in between, gaps under
   * `gapSeconds`) with at least `minTracks` distinct tracks. Longest first, then most recent.
   */
  albumRuns(
    query: InsightQuery & { gapSeconds: number; minTracks: number; limit: number },
  ): Promise<{ total: number; items: AlbumRun[] }>;
  /** Tracks played several times in a row, longest runs first. */
  repeats(query: InsightQuery & { limit: number }): Promise<Repeat[]>;
  /** The n-th listen of all time for each n (absent when the user has fewer listens). */
  milestones(query: { userId: UserId; ns: number[] }): Promise<Milestone[]>;
  /** Top tracks within each window (one per past year for "on this day"). */
  topInWindows(query: {
    userId: UserId;
    windows: TimeWindow[];
    limit: number;
  }): Promise<{ listenCount: number; items: EntityCount[] }[]>;
}

/**
 * Loved tracks ("coups de cœur", one row per artist + title) and the current obsession (at most one track
 * per user, shown on the profile). Both are keyed by names, like listens, so they survive re-imports.
 */
export interface FavouriteRepository {
  /** Adds or refreshes a loved track. */
  love(userId: UserId, track: FavouriteTrack): Promise<void>;
  unlove(userId: UserId, artistName: string, trackName: string): Promise<void>;
  /** When the track was loved, or null when it is not. One indexed read. */
  lovedAt(userId: UserId, artistName: string, trackName: string): Promise<number | null>;
  /** Newest first. */
  loved(
    userId: UserId,
    limit: number,
    offset: number,
  ): Promise<{ items: FavouriteTrack[]; total: number }>;
  /** Replaces the obsession, or clears it with null, closing the current period of the history. */
  setObsession(userId: UserId, track: FavouriteTrack | null, at: number): Promise<void>;
  obsession(userId: UserId): Promise<FavouriteTrack | null>;
  /** Removes one period of the history (the owner's own). False when there was none with that id. */
  deleteObsessionPeriod(userId: UserId, id: number): Promise<boolean>;
  /** Every obsession, newest first, and the longest one (an open period counts up to `now`). */
  obsessionHistory(
    userId: UserId,
    limit: number,
    offset: number,
    now: number,
  ): Promise<{ items: ObsessionPeriod[]; total: number; longest: ObsessionPeriod | null }>;
}

/** Instance-wide settings and the facts they depend on. Every method is one indexed read or write. */
export interface InstanceRepository {
  /** Whether any account exists, and the value of one setting (null when unset), in one round trip. */
  hasUsersAndSetting(key: string): Promise<[boolean, string | null]>;
  setSetting(key: string, value: string): Promise<void>;
  /** The first account (the instance owner): its profile id and name, or null on an empty instance. */
  owner(): Promise<{ id: UserId; name: string } | null>;
}

/** One track title taking another spelling, under its first credited artist. */
export interface TrackRename {
  key: [artistKey: string, trackKey: string];
  artist: string;
  from: string;
  to: string;
}

/** Which artist names a library uses, and the aliases learned for names that arrive in several forms. */
/** A track's fullest credit, and the album it was heard on ("" unknown, null: holds for any album). */
export interface TrackCredit {
  credit: string;
  albumKey: string | null;
}

/** A joint credit heard for a track whose fullest credit is not known yet, or names fewer artists. */
export interface NewTrackCredit {
  key: [artistKey: string, trackKey: string];
  track: string;
  credit: string;
  album: string | null;
  albumKey: string;
}

export interface ArtistRepository {
  /** The subset of `names` that the user already has listens under. One indexed lookup per name, one round trip. */
  known(userId: UserId, names: string[]): Promise<Set<string>>;
  aliases(names: string[]): Promise<Map<string, string>>;
  learnAliases(pairs: [alias: string, artist: string][]): Promise<void>;
  /**
   * A fuller edition arrived ("Midnights (3am Edition)" after "Midnights"): the album's name becomes `to`, for
   * the key and for the user's listens, loved tracks and obsessions of `artist` (and of the joint credits naming
   * it) stored under `from`. Bumps the user's data version. One round trip.
   */
  renameAlbum(
    userId: UserId,
    key: [artistKey: string, albumKey: string],
    artist: string,
    from: string,
    to: string,
  ): Promise<void>;
  /**
   * The name each artist spelling key (`artistKey`) and each album (`artistKey\u0000albumKey`) is stored under.
   * and each joint credit (`creditKey`, its artists in any order) is stored under, and each track title
   * (`artistKey\u0000trackKey`).
   * Keys not seen before are recorded with the name given; a key already recorded keeps its name. One round trip.
   */
  names(
    artists: [key: string, artist: string][],
    albums: [artistKey: string, albumKey: string, album: string][],
    credits?: [key: string, credit: string][],
    tracks?: [artistKey: string, trackKey: string, track: string][],
    /** Titles whose fullest credit is wanted; only read. */
    songs?: [artistKey: string, trackKey: string][],
  ): Promise<{
    artists: Map<string, string>;
    albums: Map<string, string>;
    credits: Map<string, string>;
    tracks: Map<string, string>;
    songs: Map<string, TrackCredit>;
  }>;
  /**
   * Records joint credits as their track's fullest one, and gives them to the user's earlier listens naming fewer of
   * its artists. When there are such listens, only if they are the same track: some share the album (or none has
   * one), and no "Title (feat. X)" is kept apart ("Karma" and its Ice Spice remix). Returns the credits recorded,
   * by `artistKey\u0000trackKey`. One round trip.
   */
  learnCredits(userId: UserId, credits: NewTrackCredit[]): Promise<Map<string, TrackCredit>>;
  /**
   * Better spellings arrived ("HIGH" after "High"): each title becomes `to`, for its key and for the user's listens,
   * loved tracks and obsessions credited first to `artist`. Bumps the user's data version. One round trip.
   */
  renameTracks(userId: UserId, renames: TrackRename[]): Promise<void>;
  /** Whether the user has a listen of `track` on `album` by `artist` (its own credit or a joint credit naming it). */
  albumHasTrack(userId: UserId, artist: string, album: string, track: string): Promise<boolean>;
  /**
   * The album of each (credit, title) among the user's listens, for those heard on exactly one album; by
   * `credit\u0000title`. A title on several albums, or on none, is left out. One round trip.
   */
  albumsOf(userId: UserId, tracks: [artist: string, track: string][]): Promise<Map<string, string>>;
  /** (artist, album) pairs of the user's listens, other artists than `name`, whose album title starts with `name`. At most 20. */
  albumsStartingWith(userId: UserId, name: string): Promise<{ artist: string; album: string }[]>;
}

/**
 * What the user decided about artists. A hidden artist, and every joint credit naming them, is left out of all reads
 * that name an artist, album or track; plain totals (listens, time, streaks) still count their listens.
 */
export interface ArtistChoiceRepository {
  all(userId: UserId): Promise<Map<string, ArtistChoice>>;
  /** Bumps the user's hidden version when it changes who is hidden. */
  set(userId: UserId, artist: string, choice: ArtistChoice, at: number): Promise<void>;
  clear(userId: UserId, artist: string): Promise<void>;
}

/** Frozen moments of an artist's page: copies, never recomputed. */
export interface ArtistMomentRepository {
  add(userId: UserId, moment: NewArtistMoment): Promise<ArtistMoment>;
  /** One artist's moments, newest first. */
  list(userId: UserId, artist: string, limit: number): Promise<ArtistMoment[]>;
}

/** Search inside one user's listens. */
export interface SearchRepository {
  /** `text` is matched anywhere in artist, album and track names (case-insensitive for Latin letters). */
  search(userId: UserId, text: string, limit: number): Promise<SearchResults>;
}

export interface Repositories {
  users: UserRepository;
  favourites: FavouriteRepository;
  listens: ListenRepository;
  playingNow: PlayingNowRepository;
  imports: ImportRepository;
  stats: StatsRepository;
  insights: InsightsRepository;
  instance: InstanceRepository;
  artists: ArtistRepository;
  choices: ArtistChoiceRepository;
  moments: ArtistMomentRepository;
  search: SearchRepository;
}

export interface Cache {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
}

/** Returns the current time in Unix seconds. Injected so tests control time. */
export type Clock = () => number;

export const systemClock: Clock = () => Math.floor(Date.now() / 1000);
