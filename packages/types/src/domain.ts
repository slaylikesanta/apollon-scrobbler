/**
 * Domain shapes used between core services and storage adapters.
 * Timestamps are Unix seconds (UTC) everywhere.
 */
import type { AdditionalInfo, StatsEntity, StatsRange, TrackMetadata } from "./listenbrainz.ts";

export type UserId = number;

export interface User {
  id: UserId;
  name: string;
  createdAt: number;
  /** Maintained by the storage layer on every insert and delete. */
  listenCount: number;
  /** When true, only the owner can read this user's listens and stats. */
  isPrivate: boolean;
  /** Increases with every change to the user's listens; stats caches are keyed by it. */
  dataVersion: number;
  /** Increases when an artist is hidden or shown again; part of the stats cache keys. */
  hiddenVersion: number;
  /** Profile accent colour, `#rrggbb`, or null for the default. */
  accent: string | null;
}

/** A listen validated by core and ready to be stored. */
export interface NewListen {
  listenedAt: number;
  recordingMsid: string;
  artistName: string;
  trackName: string;
  releaseName: string | null;
  recordingMbid: string | null;
  releaseMbid: string | null;
  artistMbids: string[];
  additionalInfo: AdditionalInfo;
}

export interface StoredListen extends NewListen {
  userId: UserId;
  insertedAt: number;
}

export interface PlayingNow {
  userId: UserId;
  trackMetadata: TrackMetadata;
  expiresAt: number;
}

export interface ListenQuery {
  userId: UserId;
  /** Also the listens of hidden artists (the owner's export). Default false. */
  includeHidden?: boolean;
  /** Only listens strictly older than this. */
  maxTs?: number;
  /** Only listens strictly newer than this. */
  minTs?: number;
  limit: number;
}

export interface ListenPage {
  listens: StoredListen[];
  oldestListenTs: number | null;
  latestListenTs: number | null;
}

export interface TimeWindow {
  /** Inclusive. */
  fromTs: number;
  /** Inclusive. */
  toTs: number;
}

export interface TopQuery {
  userId: UserId;
  entity: StatsEntity;
  window: TimeWindow;
  limit: number;
  offset: number;
}

export interface TopRow {
  artistName: string;
  artistMbids: string[];
  trackName: string | null;
  releaseName: string | null;
  recordingMbid: string | null;
  releaseMbid: string | null;
  listenCount: number;
}

export interface TopResult {
  rows: TopRow[];
  /** Number of distinct entities in the window (for pagination). */
  total: number;
}

export interface StatsResult extends TopResult {
  entity: StatsEntity;
  range: StatsRange;
  window: TimeWindow;
  lastUpdated: number;
}

export interface ActivityQuery {
  userId: UserId;
  window: TimeWindow;
  /** Shift applied before cutting days, so days follow the viewer's local midnight. */
  utcOffsetSeconds: number;
}

export interface ActivityDay {
  /** Local calendar day, `YYYY-MM-DD`. */
  date: string;
  listenCount: number;
}

export interface Summary {
  listenCount: number;
  artistCount: number;
  recordingCount: number;
  releaseCount: number;
  firstListenedAt: number | null;
  lastListenedAt: number | null;
}

export interface ArtistTrack {
  /** The track's fullest credit: on a guest's page, it starts with the artist whose track it is. */
  creditName: string;
  trackName: string;
  releaseName: string | null;
  recordingMbid: string | null;
  listenCount: number;
}

export interface ArtistAlbum {
  /** The artist whose album it is: another one on a guest's page. */
  leadName: string;
  releaseName: string;
  releaseMbid: string | null;
  listenCount: number;
  /** Distinct tracks of this album that were played. */
  trackCount: number;
  firstListenedAt: number;
  lastListenedAt: number;
}

export interface ArtistDetail {
  artistName: string;
  artistMbids: string[];
  listenCount: number;
  firstListenedAt: number | null;
  lastListenedAt: number | null;
  /** The titles heard at `firstListenedAt` and `lastListenedAt`. */
  firstTrack: string | null;
  lastTrack: string | null;
  topTracks: ArtistTrack[];
  /** This artist's albums, most played first. */
  albums: ArtistAlbum[];
  /** Distinct albums of this artist in the window. */
  albumCount: number;
  /** Distinct tracks of this artist in the window. */
  trackCount: number;
}

/** What the user decided about an artist they lost sight of. */
export type ArtistChoice = "kept" | "hidden";

/** An artist with no recent listen, and the first and last tracks heard from them. */
export interface LostArtist {
  artistName: string;
  listenCount: number;
  firstListenedAt: number;
  firstTrack: string;
  lastListenedAt: number;
  lastTrack: string;
}

/** One of an artist's most played tracks, as a frozen moment keeps it. */
export interface MomentTrack {
  /** The credit as the page showed it. */
  artist: string;
  track: string;
  album: string | null;
  listenCount: number;
}

/** What an artist's page said over all time when the user froze it. A copy: later listens change nothing. */
export interface NewArtistMoment {
  artistName: string;
  capturedAt: number;
  /** The address of the picture the page showed, if any. */
  photo: string | null;
  listenCount: number;
  trackCount: number;
  firstListenedAt: number | null;
  firstTrack: string | null;
  lastListenedAt: number | null;
  lastTrack: string | null;
  topTracks: MomentTrack[];
}

export interface ArtistMoment extends NewArtistMoment {
  id: number;
}

export interface ArtistQuery {
  userId: UserId;
  artistName: string;
  window: TimeWindow;
  limit: number;
}

/** A track the user loves, or their current obsession. `at` is when it was set (Unix seconds). */
/** A past or current obsession: `at` is when it started, `endedAt` when it was replaced (null while current). */
export interface ObsessionPeriod extends FavouriteTrack {
  id: number;
  endedAt: number | null;
}

export interface FavouriteTrack {
  artistName: string;
  trackName: string;
  releaseName: string | null;
  recordingMbid: string | null;
  releaseMbid: string | null;
  at: number;
}

/** What a search over one user's library finds, most listened first (names starting with the text first). */
export interface SearchResults {
  artists: { artistName: string; listenCount: number }[];
  albums: {
    artistName: string;
    releaseName: string;
    releaseMbid: string | null;
    listenCount: number;
  }[];
  tracks: {
    artistName: string;
    trackName: string;
    releaseName: string | null;
    releaseMbid: string | null;
    listenCount: number;
  }[];
}
