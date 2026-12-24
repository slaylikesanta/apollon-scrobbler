/** Shapes of the native API (/v1), as documented in its OpenAPI. Timestamps are Unix seconds (UTC). */

export type Range =
  | "this_week"
  | "this_month"
  | "this_year"
  | "week"
  | "month"
  | "quarter"
  | "half_yearly"
  | "year"
  | "all_time"
  /** One calendar year (UTC), "2025". */
  | `${number}`;

export type Entity = "artists" | "recordings" | "releases";

export interface Me {
  userName: string;
  listenCount: number;
  createdAt: number;
  private: boolean;
  /** The instance owner (first account): the only one who can open or close sign-up. */
  owner?: boolean;
  /** Profile accent colour, `#rrggbb`, or null for the default. */
  accent?: string | null;
}

/** GET /v1/users/{userName}: a profile's public card. */
export interface Profile {
  userName: string;
  createdAt: number;
  listenCount: number;
  accent: string | null;
}

/** GET /v1/instance: public, whether sign-up is open and whose instance it is. */
export interface Instance {
  signupOpen: boolean;
  /** User name of the instance owner (the first account), null before it exists. */
  owner: string | null;
}

/** GET /v1/instance/settings and PATCH /v1/instance: the owner only. */
export interface InstanceSettings {
  signupOpen: boolean;
  hasUsers: boolean;
}

export interface Mbids {
  recording?: string | null;
  release?: string | null;
  artists?: string[];
}

export interface Track {
  artist: string;
  track: string;
  album?: string | null;
  durationMs?: number | null;
  mbids?: Mbids;
  /** Whatever else the client sent (player, client name…). */
  extra?: Record<string, unknown>;
}

export interface Listen extends Track {
  id: string;
  listenedAt: number;
  insertedAt: number;
}

export interface ListensPage {
  userName: string;
  count: number;
  listens: Listen[];
  oldestListenedAt: number | null;
  latestListenedAt: number | null;
  next: number | null;
}

export interface NowPlaying {
  userName: string;
  nowPlaying: Track | null;
}

interface Ranged {
  range: Range;
  from: number;
  to: number;
  lastUpdated?: number;
}

export interface TopItem {
  artist: string;
  track?: string | null;
  album?: string | null;
  mbids?: Mbids;
  listenCount: number;
}

export interface Top extends Ranged {
  entity: Entity;
  total: number;
  offset: number;
  items: TopItem[];
}

export interface Summary extends Ranged {
  listenCount: number;
  artistCount: number;
  recordingCount: number;
  releaseCount: number;
  firstListenedAt: number | null;
  lastListenedAt: number | null;
  activeDays: number;
  averagePerDay: number;
  averagePerActiveDay: number;
  busiestDay?: { date: string; listenCount: number };
  listeningTime: { totalMs: number; listensWithDuration: number };
}

export interface Activity extends Ranged {
  granularity: "day" | "week" | "month" | "year";
  periods?: { period: string; listenCount: number }[];
  days?: { date: string; listenCount: number }[];
}

export interface Clock extends Ranged {
  hours: { hour: number; listenCount: number }[];
  weekdays: { weekday: string; listenCount: number }[];
  heatmap: number[][];
}

export interface Streaks {
  activeDays: number;
  current: { days: number; since: string | null };
  /** Null before the first listen. */
  longest: { days: number; from: string; to: string } | null;
}

/** A row of the insight lists: an artist, a track or an album depending on the endpoint. */
export interface EntityRow {
  artistName: string;
  trackName?: string | null;
  releaseName?: string | null;
  listenCount: number;
}

export interface Discovery extends EntityRow {
  firstListenedAt: number;
}

export interface Discoveries extends Ranged {
  artists: { total: number; items: Discovery[] };
  tracks: { total: number; items: Discovery[] };
}

export interface Forgotten {
  months: number;
  minListens: number;
  entity: Entity;
  items: (EntityRow & { lastListenedAt: number })[];
}

export interface Change extends EntityRow {
  current: number;
  previous: number;
  change: number;
}

export interface OnRepeat {
  from: number;
  to: number;
  items: Change[];
}

export interface Trends extends Ranged {
  previous: { from: number; to: number };
  rising: Change[];
  falling: Change[];
}

export interface Compare extends Ranged {
  current: Record<string, number>;
  before: Record<string, number>;
  changePercent: Record<string, number | null>;
}

export interface OneShots extends Ranged {
  total: number;
  items: EntityRow[];
}

export interface Diversity extends Ranged {
  listenCount: number;
  artistCount: number;
  topArtistListens: number;
  top10ArtistListens: number;
  topArtistShare: number;
  top10ArtistShare: number;
  uniqueArtistRatio: number;
}

export interface Sessions extends Ranged {
  gapMinutes: number;
  sessionCount: number;
  averageListens: number;
  averageDurationSeconds: number;
  longest: { listenCount: number; startedAt: number; endedAt: number } | null;
}

export interface Milestones {
  listenCount: number;
  next: number | null;
  items: {
    n: number;
    listenedAt: number;
    artistName: string;
    trackName: string;
    releaseName?: string | null;
  }[];
}

export interface OnThisDay {
  date: string;
  years: { year: number; yearsAgo: number; listenCount: number; tracks: EntityRow[] }[];
}

export interface Wrapped {
  year: number;
  /** Year of the first listen (local time): the years from it to now have a review. */
  firstYear: number;
  from: number;
  to: number;
  listenCount: number;
  artistCount: number;
  recordingCount: number;
  releaseCount: number;
  firstListenedAt: number | null;
  lastListenedAt: number | null;
  listeningTimeMs: number;
  activeDays: number;
  averagePerDay: number;
  longestStreakDays: number;
  longestStreak: { days: number; from: string; to: string } | null;
  busiestDay?: { date: string; listenCount: number } | null;
  busiestMonth?: { month: string; listenCount: number } | null;
  favouriteHour?: { hour: number; listenCount: number } | null;
  months: {
    month: string;
    listenCount: number;
    topArtist: { artist: string; listenCount: number } | null;
  }[];
  /** Listens per local hour (24) and per weekday (7, Monday first). */
  hours: number[];
  weekdays: number[];
  topArtists: { artist: string; listenCount: number; listeningTimeMs: number }[];
  topTracks: {
    artist: string;
    track: string;
    album: string | null;
    listenCount: number;
    listeningTimeMs: number;
  }[];
  topAlbums: { artist: string; album: string; listenCount: number; listeningTimeMs: number }[];
  /** Sizes of the full lists behind the tops (`stats.yearList`). */
  topCounts: { artists: number; recordings: number; releases: number };
  newArtists: number;
  newTracks: number;
  topDiscoveries: Discovery[];
  topNewTracks: Discovery[];
  longestSession?: { listenCount: number; startedAt: number; endedAt: number } | null;
  sessionCount: number;
  previousYear: {
    year: number;
    listenCount: number;
    artistCount: number;
    recordingCount: number;
    listeningTimeMs: number;
    listenChange: number | null;
    artistChange: number | null;
    timeChange: number | null;
  } | null;
}

/** The full lists behind a year in review. */
export type YearListName = Entity | "new-artists" | "new-recordings";

export interface YearList {
  year: number;
  list: YearListName;
  from: number;
  to: number;
  /** Rows in the whole list. */
  total: number;
  limit: number;
  offset: number;
  /** Tops carry a listening time, discoveries the date of the first listen. */
  items: (EntityRow & { listeningTimeMs?: number; firstListenedAt?: number })[];
}

export interface PlatformCount {
  /** Null: the listens name no platform. */
  platform: string | null;
  listenCount: number;
}

/** GET /v1/users/{u}/stats/sources: where the listens were played and what sent them. */
export interface Sources extends Ranged {
  total: number;
  /** Each with its most listened artists (at most 5). */
  platforms: (PlatformCount & { artists: { artist: string; listenCount: number }[] })[];
  /** `import` for every import of an export file; null: the listens name no client. */
  clients: { client: string | null; listenCount: number }[];
  /** Oldest first. */
  years: { year: number; listenCount: number; platforms: PlatformCount[] }[];
}

export interface Years {
  /** Years with at least one listen, newest first. */
  years: number[];
}

/** What an artist's page said over all time when it was frozen: a copy, never recomputed. */
export interface ArtistMoment {
  id: number;
  artist: string;
  capturedAt: number;
  /** Address of the picture kept with it. */
  photo: string | null;
  listenCount: number;
  trackCount: number;
  firstListenedAt: number | null;
  firstTrack: string | null;
  lastListenedAt: number | null;
  lastTrack: string | null;
  topTracks: { artist: string; track: string; album: string | null; listenCount: number }[];
}

export interface ArtistMoments {
  userName: string;
  artist: string;
  /** Newest first. */
  moments: ArtistMoment[];
}

export interface LostArtist {
  artist: string;
  listenCount: number;
  firstListenedAt: number;
  firstTrack: string;
  lastListenedAt: number;
  lastTrack: string;
}

export interface LostArtists {
  /** Years without a listen, and fewest listens over all time. */
  years: number;
  minListens: number;
  /** Artists still waiting for an answer, `next` included. */
  remaining: number;
  next: LostArtist | null;
  /** All of them, most played first. */
  artists: LostArtist[];
}

export interface ArtistPage extends Ranged {
  artist: string;
  mbids?: string[];
  listenCount: number;
  trackCount: number;
  albumCount: number;
  /** The first and last listens of the range, with their titles. */
  firstListenedAt: number | null;
  firstTrack: string | null;
  lastListenedAt: number | null;
  lastTrack: string | null;
  albums: {
    /** The artist whose album it is: another one on a guest's page. */
    artist: string;
    album: string;
    releaseMbid?: string | null;
    listenCount: number;
    trackCount: number;
    firstListenedAt: number;
    lastListenedAt: number;
  }[];
  topTracks: {
    /** The fullest credit, the artist whose track it is first. */
    artist: string;
    track: string;
    album?: string | null;
    recordingMbid?: string | null;
    listenCount: number;
  }[];
}

export interface Timeline extends Ranged {
  artist: string;
  granularity: "week" | "month" | "year";
  periods: { period: string; listenCount: number }[];
}

export interface AlbumPage extends Ranged {
  artist: string;
  /** The fullest credit of its listens, the artist whose it is first. */
  credit: string;
  album: string;
  listenCount: number;
  firstListenedAt: number | null;
  lastListenedAt: number | null;
  tracks: {
    trackName: string;
    listenCount: number;
    firstListenedAt: number;
    lastListenedAt: number;
  }[];
}

export interface TrackPage extends Ranged {
  artist: string;
  /** The fullest credit of its listens, the artist whose it is first. */
  credit: string;
  track: string;
  /** The album its listens name, as the rankings give it; null when none does. */
  album: string | null;
  listenCount: number;
  firstListenedAt: number | null;
  lastListenedAt: number | null;
  byMonth: { period: string; listenCount: number }[];
  /** Plays per local day ("2026-12-03"), days without a listen omitted; empty unless `granularity=day`. */
  byDay: { period: string; listenCount: number }[];
}

/** A Better Auth API key as listed (the secret itself is only returned once, at creation). */
export interface ApiKey {
  id: string;
  name: string | null;
  /** First characters of the key, to recognise it. */
  start: string | null;
  createdAt: string;
  lastRequest?: string | null;
  enabled?: boolean;
}

export interface CreatedApiKey extends ApiKey {
  key: string;
}

/** A loved track or the obsession, with when it was set. */
export interface Favourite {
  artist: string;
  track: string;
  album: string | null;
  mbids: { recording: string | null; release: string | null };
  lovedAt?: number;
  since?: number;
}

export interface LovedPage {
  userName: string;
  total: number;
  items: Favourite[];
}

/** GET /v1/users/{userName}/obsessions */
export interface ObsessionHistory {
  userName: string;
  total: number;
  /** The obsession kept longest (the current one counts up to now). */
  longest: ObsessionPeriod | null;
  items: ObsessionPeriod[];
}

/** One period of the obsession history; `until` is null for the current one. */
export interface ObsessionPeriod extends Favourite {
  id: number;
  until: number | null;
}

/** What identifies a track for loving it or making it the obsession. */
export interface TrackRef {
  artist: string;
  track: string;
  album?: string | null;
  mbids?: { recording?: string | null; release?: string | null };
}

/** What an OAuth client (e.g. an AI assistant) says about itself. Client-supplied: never proof of identity. */
export interface OAuthClientPublic {
  client_id: string;
  client_name?: string | null;
  client_uri?: string | null;
}

/** GET /v1/users/{userName}/search */
export interface SearchResults {
  userName: string;
  query: string;
  artists: { artist: string; listenCount: number }[];
  albums: {
    artist: string;
    album: string;
    mbids: { release: string | null };
    listenCount: number;
  }[];
  tracks: {
    artist: string;
    track: string;
    album: string | null;
    mbids: { release: string | null };
    listenCount: number;
  }[];
}

/** GET /v1/users/{userName}/stats/album-sessions */
export interface AlbumSessions {
  range: string;
  from: number;
  to: number;
  gapMinutes: number;
  minTracks: number;
  total: number;
  items: {
    artistName: string;
    releaseName: string;
    releaseMbid: string | null;
    trackCount: number;
    listenCount: number;
    startedAt: number;
    endedAt: number;
  }[];
  lastUpdated: number;
}
