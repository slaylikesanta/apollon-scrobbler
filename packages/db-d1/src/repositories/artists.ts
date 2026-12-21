import type { ArtistRepository } from "@scrobbler/core";
import type { D1Like } from "../d1.ts";

export function d1Artists(db: D1Like): ArtistRepository {
  return {
    async known(userId, names) {
      if (names.length === 0) return new Set();
      // One seek per name on (user_id, artist_name, listened_at): EXISTS stops at the first row.
      const { results } = await db
        .prepare(
          `SELECT n.value AS name FROM json_each(?2) AS n
           WHERE EXISTS (SELECT 1 FROM listens WHERE user_id = ?1 AND artist_name = n.value)`,
        )
        .bind(userId, JSON.stringify(names))
        .all<{ name: string }>();
      return new Set(results.map((r) => r.name));
    },
    async aliases(names) {
      if (names.length === 0) return new Map();
      const { results } = await db
        .prepare(
          "SELECT alias, artist FROM artist_aliases WHERE alias IN (SELECT value FROM json_each(?1))",
        )
        .bind(JSON.stringify(names))
        .all<{ alias: string; artist: string }>();
      return new Map(results.map((r) => [r.alias, r.artist]));
    },
    async learnAliases(pairs) {
      if (pairs.length === 0) return;
      // First form learned wins: an alias never moves to another artist on its own.
      await db
        .prepare(
          "INSERT OR IGNORE INTO artist_aliases (alias, artist) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?1)",
        )
        .bind(JSON.stringify(pairs))
        .run();
    },
    async renameAlbum(userId, [artistKey, albumKey], artist, from, to) {
      // The artist's own credit and its joint credits: each seeks (user_id, artist_name, ...).
      const credits = `(SELECT ?2 UNION SELECT credit FROM artist_credits WHERE artist = ?2)`;
      await db.batch([
        db
          .prepare("UPDATE album_names SET album = ?3 WHERE artist_key = ?1 AND album_key = ?2")
          .bind(artistKey, albumKey, to),
        ...["listens", "loved_tracks", "obsessions"].map((t) =>
          db
            .prepare(
              `UPDATE OR IGNORE ${t} SET release_name = ?4 WHERE user_id = ?1 AND artist_name IN ${credits} AND release_name = ?3`,
            )
            .bind(userId, artist, from, to),
        ),
        db.prepare("UPDATE users SET data_version = data_version + 1 WHERE id = ?1").bind(userId),
      ]);
    },
    async albumHasTrack(userId, artist, album, track) {
      // Seeks (user_id, artist_name, ...) for the artist and each of its joint credits.
      const row = await db
        .prepare(
          `SELECT 1 FROM listens WHERE user_id = ?1
             AND artist_name IN (SELECT ?2 UNION SELECT credit FROM artist_credits WHERE artist = ?2)
             AND release_name = ?3 AND track_name = ?4 LIMIT 1`,
        )
        .bind(userId, artist, album, track)
        .first();
      return row !== null;
    },
    async names(artists, albums, credits = []) {
      if (artists.length === 0 && albums.length === 0 && credits.length === 0)
        return { artists: new Map(), albums: new Map(), credits: new Map() };
      const [a, b, c] = [JSON.stringify(artists), JSON.stringify(albums), JSON.stringify(credits)];
      // Record the new keys, then read every key back: one batch, so one round trip.
      const [, readArtists, , readAlbums, , readCredits] = await db.batch([
        db
          .prepare(
            "INSERT OR IGNORE INTO artist_spellings (key, artist) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?1)",
          )
          .bind(a),
        db
          .prepare(
            "SELECT key, artist FROM artist_spellings WHERE key IN (SELECT json_extract(value, '$[0]') FROM json_each(?1))",
          )
          .bind(a),
        db
          .prepare(
            "INSERT OR IGNORE INTO album_names (artist_key, album_key, album) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?1)",
          )
          .bind(b),
        db
          .prepare(
            `SELECT n.artist_key, n.album_key, n.album FROM json_each(?1) AS e
             JOIN album_names AS n ON n.artist_key = json_extract(e.value, '$[0]') AND n.album_key = json_extract(e.value, '$[1]')`,
          )
          .bind(b),
        db
          .prepare(
            "INSERT OR IGNORE INTO credit_orders (key, credit) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?1)",
          )
          .bind(c),
        db
          .prepare(
            "SELECT key, credit FROM credit_orders WHERE key IN (SELECT json_extract(value, '$[0]') FROM json_each(?1))",
          )
          .bind(c),
      ]);
      return {
        credits: new Map(
          ((readCredits?.results ?? []) as { key: string; credit: string }[]).map((r) => [
            r.key,
            r.credit,
          ]),
        ),
        artists: new Map(
          ((readArtists?.results ?? []) as { key: string; artist: string }[]).map((r) => [
            r.key,
            r.artist,
          ]),
        ),
        albums: new Map(
          (
            (readAlbums?.results ?? []) as {
              artist_key: string;
              album_key: string;
              album: string;
            }[]
          ).map((r) => [`${r.artist_key}\u0000${r.album_key}`, r.album]),
        ),
      };
    },
    async albumsStartingWith(userId, name) {
      // Reads the user's listens (no index on release_name): only run for a native-script name seen for the
      // first time, which then becomes known or an alias and never costs this again.
      const { results } = await db
        .prepare(
          `SELECT DISTINCT artist_name AS artist, release_name AS album FROM listens
           WHERE user_id = ?1 AND artist_name <> ?2 AND substr(release_name, 1, length(?2)) = ?2
           LIMIT 20`,
        )
        .bind(userId, name)
        .all<{ artist: string; album: string }>();
      return results;
    },
  };
}
