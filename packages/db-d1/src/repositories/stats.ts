import type { StatsRepository } from "@scrobbler/core";
import type { StatsEntity, TopRow } from "@scrobbler/types";
import {
  ALBUM_ARTIST,
  ALBUM_LISTENS,
  ARTIST,
  ARTIST_LISTENS,
  creditedTo,
  VISIBLE,
} from "../artists.ts";
import type { D1Like } from "../d1.ts";
import { parseJson } from "../rows.ts";

interface EntitySql {
  /** Columns besides the count (artist_name first). */
  select: string;
  from: string;
  group: string;
  filter: string;
}

const ENTITIES: Record<StatsEntity, EntitySql> = {
  // A joint credit counts for each of its artists; its MBIDs belong to the credit, so they are dropped.
  artists: {
    select: `${ARTIST} AS artist_name, max(CASE WHEN artist IS NULL THEN artist_mbids END) AS artist_mbids`,
    from: ARTIST_LISTENS,
    group: ARTIST,
    filter: "",
  },
  // A track counts for its first credited artist: "Gárgolas" by "Yng Lvcas" and by "Yng Lvcas & FUFU" is one
  // track, shown with its fullest credit.
  recordings: {
    select:
      "max(artist_name) AS artist_name, track_name, max(release_name) AS release_name, max(recording_mbid) AS recording_mbid, max(release_mbid) AS release_mbid, max(artist_mbids) AS artist_mbids",
    from: ALBUM_LISTENS,
    group: `${ALBUM_ARTIST}, track_name`,
    filter: "",
  },
  // An album counts for its first credited artist, joint credits included.
  releases: {
    select: `${ALBUM_ARTIST} AS artist_name, release_name, max(release_mbid) AS release_mbid, max(CASE WHEN album_lead IS NULL THEN artist_mbids END) AS artist_mbids`,
    from: ALBUM_LISTENS,
    group: `${ALBUM_ARTIST}, release_name`,
    filter: " AND release_name IS NOT NULL",
  },
};

interface StatsRow {
  artist_name: string;
  artist_mbids: string | null;
  track_name?: string | null;
  release_name?: string | null;
  recording_mbid?: string | null;
  release_mbid?: string | null;
  listen_count: number;
}

/** The title heard from the artist bound at `?n` at a time already known to have one: one index seek. */
const trackAt = (time: string, n: number) =>
  `(SELECT track_name FROM listens WHERE user_id = ?1 AND listened_at = ${time} AND ${creditedTo(n)} AND ${VISIBLE} ORDER BY track_name LIMIT 1)`;

export function d1Stats(db: D1Like): StatsRepository {
  return {
    async top({ userId, entity, window, limit, offset }) {
      const e = ENTITIES[entity];
      // The (user_id, listened_at, ...) index bounds the scan to the window.
      const where = `WHERE user_id = ?1 AND listened_at BETWEEN ?2 AND ?3 AND ${VISIBLE}${e.filter}`;
      const [rows, total] = await db.batch([
        db
          .prepare(
            `SELECT ${e.select}, count(*) AS listen_count FROM ${e.from} ${where} GROUP BY ${e.group} ORDER BY listen_count DESC, ${e.group} LIMIT ?4 OFFSET ?5`,
          )
          .bind(userId, window.fromTs, window.toTs, limit, offset),
        db
          .prepare(
            `SELECT count(*) AS n FROM (SELECT 1 FROM ${e.from} ${where} GROUP BY ${e.group})`,
          )
          .bind(userId, window.fromTs, window.toTs),
      ]);
      const out: TopRow[] = ((rows?.results ?? []) as StatsRow[]).map((r) => ({
        artistName: r.artist_name,
        artistMbids: parseJson<string[]>(r.artist_mbids, []),
        trackName: r.track_name ?? null,
        releaseName: r.release_name ?? null,
        recordingMbid: r.recording_mbid ?? null,
        releaseMbid: r.release_mbid ?? null,
        listenCount: r.listen_count,
      }));
      return { rows: out, total: ((total?.results[0] ?? { n: 0 }) as { n: number }).n };
    },

    async activity({ userId, window, utcOffsetSeconds }) {
      const { results } = await db
        .prepare(
          "SELECT (listened_at + CAST(?4 AS INTEGER)) / 86400 AS day, count(*) AS listen_count FROM listens WHERE user_id = ?1 AND listened_at BETWEEN ?2 AND ?3 GROUP BY day ORDER BY day",
        )
        .bind(userId, window.fromTs, window.toTs, utcOffsetSeconds)
        .all<{ day: number; listen_count: number }>();
      return results.map((r) => ({ day: r.day, listenCount: r.listen_count }));
    },

    async summary(userId, window) {
      // One pass over the window: hidden artists' listens count, but not their names (see VISIBLE); the composite key separates artist and title with a NUL character.
      const row = await db
        .prepare(
          `SELECT count(*) AS listens,
                  (SELECT count(DISTINCT ${ARTIST}) FROM ${ARTIST_LISTENS} WHERE user_id = ?1 AND listened_at BETWEEN ?2 AND ?3 AND ${VISIBLE}) AS artists,
                  count(DISTINCT CASE WHEN ${VISIBLE} THEN ${ALBUM_ARTIST} || char(0) || track_name END) AS recordings,
                  count(DISTINCT CASE WHEN ${VISIBLE} THEN ${ALBUM_ARTIST} || char(0) || release_name END) AS releases,
                  min(listened_at) AS first, max(listened_at) AS last
           FROM ${ALBUM_LISTENS} WHERE user_id = ?1 AND listened_at BETWEEN ?2 AND ?3`,
        )
        .bind(userId, window.fromTs, window.toTs)
        .first<{
          listens: number;
          artists: number;
          recordings: number;
          releases: number;
          first: number | null;
          last: number | null;
        }>();
      return {
        listenCount: row?.listens ?? 0,
        artistCount: row?.artists ?? 0,
        recordingCount: row?.recordings ?? 0,
        releaseCount: row?.releases ?? 0,
        firstListenedAt: row?.first ?? null,
        lastListenedAt: row?.last ?? null,
      };
    },

    async artist({ userId, artistName, window, limit }) {
      // All three statements are bounded by the (user_id, artist_name, listened_at) index, once per credit
      // naming the artist (their own name and joint credits). Tracks and albums are their first credited
      // artist's, as in the tops: a guest's page names that artist, who has the sleeve and the track's page.
      const where = `WHERE user_id = ?1 AND ${creditedTo(2)} AND ${VISIBLE} AND listened_at BETWEEN ?3 AND ?4`;
      const [head, tracks, albums] = await db.batch([
        db
          .prepare(
            `SELECT h.*, ${trackAt("h.first", 2)} AS first_track, ${trackAt("h.last", 2)} AS last_track FROM (SELECT count(*) AS listens, count(DISTINCT ${ALBUM_ARTIST} || char(0) || track_name) AS tracks, count(DISTINCT ${ALBUM_ARTIST} || char(0) || release_name) AS albums, min(listened_at) AS first, max(listened_at) AS last, max(CASE WHEN artist_name = ?2 THEN artist_mbids END) AS artist_mbids FROM ${ALBUM_LISTENS} ${where}) h`,
          )
          .bind(userId, artistName, window.fromTs, window.toTs),
        db
          .prepare(
            `SELECT max(artist_name) AS credit, track_name, max(release_name) AS release_name, max(recording_mbid) AS recording_mbid, count(*) AS listen_count FROM ${ALBUM_LISTENS} ${where} GROUP BY ${ALBUM_ARTIST}, track_name ORDER BY listen_count DESC, track_name LIMIT ?5`,
          )
          .bind(userId, artistName, window.fromTs, window.toTs, limit),
        db
          .prepare(
            `SELECT ${ALBUM_ARTIST} AS lead, release_name, max(release_mbid) AS release_mbid, count(*) AS listen_count, count(DISTINCT track_name) AS tracks, min(listened_at) AS first, max(listened_at) AS last FROM ${ALBUM_LISTENS} ${where} AND release_name IS NOT NULL GROUP BY ${ALBUM_ARTIST}, release_name ORDER BY listen_count DESC, release_name LIMIT ?5`,
          )
          .bind(userId, artistName, window.fromTs, window.toTs, limit),
      ]);
      const h = head?.results[0] as
        | {
            listens: number;
            tracks: number;
            albums: number;
            first: number | null;
            last: number | null;
            artist_mbids: string | null;
            first_track: string | null;
            last_track: string | null;
          }
        | undefined;
      if (!h || h.listens === 0) return null;
      const rows = (tracks?.results ?? []) as {
        credit: string;
        track_name: string;
        release_name: string | null;
        recording_mbid: string | null;
        listen_count: number;
      }[];
      return {
        artistName,
        artistMbids: parseJson<string[]>(h.artist_mbids, []),
        listenCount: h.listens,
        trackCount: h.tracks,
        albumCount: h.albums,
        firstListenedAt: h.first,
        lastListenedAt: h.last,
        firstTrack: h.first_track,
        lastTrack: h.last_track,
        topTracks: rows.map((r) => ({
          creditName: r.credit,
          trackName: r.track_name,
          releaseName: r.release_name,
          recordingMbid: r.recording_mbid,
          listenCount: r.listen_count,
        })),
        albums: (
          (albums?.results ?? []) as {
            lead: string;
            release_name: string;
            release_mbid: string | null;
            listen_count: number;
            tracks: number;
            first: number;
            last: number;
          }[]
        ).map((a) => ({
          leadName: a.lead,
          releaseName: a.release_name,
          releaseMbid: a.release_mbid,
          listenCount: a.listen_count,
          trackCount: a.tracks,
          firstListenedAt: a.first,
          lastListenedAt: a.last,
        })),
      };
    },
  };
}
