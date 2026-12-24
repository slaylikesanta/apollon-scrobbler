import type { ArtistMomentRepository } from "@scrobbler/core";
import type { ArtistMoment, MomentTrack } from "@scrobbler/types";
import type { D1Like } from "../d1.ts";

interface Row {
  id: number;
  artist: string;
  captured_at: number;
  photo: string | null;
  listen_count: number;
  track_count: number;
  first_listened_at: number | null;
  first_track: string | null;
  last_listened_at: number | null;
  last_track: string | null;
  top_tracks: string;
}

const toMoment = (r: Row): ArtistMoment => ({
  id: r.id,
  artistName: r.artist,
  capturedAt: r.captured_at,
  photo: r.photo,
  listenCount: r.listen_count,
  trackCount: r.track_count,
  firstListenedAt: r.first_listened_at,
  firstTrack: r.first_track,
  lastListenedAt: r.last_listened_at,
  lastTrack: r.last_track,
  topTracks: JSON.parse(r.top_tracks) as MomentTrack[],
});

const COLUMNS = `id, artist, captured_at, photo, listen_count, track_count, first_listened_at, first_track,
  last_listened_at, last_track, top_tracks`;

export function d1Moments(db: D1Like): ArtistMomentRepository {
  return {
    async add(userId, m) {
      const row = await db
        .prepare(
          `INSERT INTO artist_moments (user_id, artist, captured_at, photo, listen_count, track_count,
             first_listened_at, first_track, last_listened_at, last_track, top_tracks)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
           RETURNING ${COLUMNS}`,
        )
        .bind(
          userId,
          m.artistName,
          m.capturedAt,
          m.photo,
          m.listenCount,
          m.trackCount,
          m.firstListenedAt,
          m.firstTrack,
          m.lastListenedAt,
          m.lastTrack,
          JSON.stringify(m.topTracks),
        )
        .first<Row>();
      return toMoment(row!);
    },

    async list(userId, artist, limit) {
      const { results } = await db
        .prepare(
          `SELECT ${COLUMNS} FROM artist_moments WHERE user_id = ?1 AND artist = ?2
           ORDER BY captured_at DESC, id DESC LIMIT ?3`,
        )
        .bind(userId, artist, limit)
        .all<Row>();
      return results.map(toMoment);
    },
  };
}
