import { type ArtistRepository, creditPairs, splitArtistCredit } from "@scrobbler/core";
import { INSERT_CREDITS_SQL } from "../artists.ts";
import type { D1Like } from "../d1.ts";

const creditsByKey = (rows: unknown[] = []) =>
  new Map(
    (
      rows as { artist_key: string; track_key: string; credit: string; album_key: string | null }[]
    ).map((r) => [
      `${r.artist_key}\u0000${r.track_key}`,
      { credit: r.credit, albumKey: r.album_key },
    ]),
  );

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
    async renameTracks(userId, renames) {
      if (renames.length === 0) return;
      // The artist's own credit and the joint credits it leads: each seeks (user_id, artist_name, ...).
      const credits = `(SELECT ?2 UNION SELECT credit FROM artist_credits WHERE artist = ?2 AND pos = 0)`;
      const where = `user_id = ?1 AND artist_name IN ${credits} AND track_name = ?3`;
      await db.batch([
        ...renames.flatMap(({ key: [artistKey], artist, from, to }) => [
          // By name, not by key: titles recorded under this one ("T (feat. X)") follow it.
          db
            .prepare("UPDATE track_names SET track = ?3 WHERE artist_key = ?1 AND track = ?2")
            .bind(artistKey, from, to),
          ...["listens", "loved_tracks", "obsessions", "obsession_history"].map((t) =>
            db
              .prepare(`UPDATE OR IGNORE ${t} SET track_name = ?4 WHERE ${where}`)
              .bind(userId, artist, from, to),
          ),
          // A track loved under both spellings stays loved once.
          db.prepare(`DELETE FROM loved_tracks WHERE ${where}`).bind(userId, artist, from),
        ]),
        db.prepare("UPDATE users SET data_version = data_version + 1 WHERE id = ?1").bind(userId),
      ]);
    },
    async learnCredits(userId, credits) {
      if (credits.length === 0) return new Map();
      // The credits led by the same artist that name fewer of its artists, the lead alone included.
      const fewer = `(SELECT ?2 UNION SELECT c.credit FROM artist_credits AS c WHERE c.artist = ?2 AND c.pos = 0 AND c.credit <> ?4
        AND NOT EXISTS (SELECT 1 FROM artist_credits AS x WHERE x.credit = c.credit AND x.artist NOT IN (SELECT value FROM json_each(?5))))`;
      const partial = `user_id = ?1 AND artist_name IN ${fewer} AND track_name = ?3`;
      const known =
        "EXISTS (SELECT 1 FROM track_credits WHERE artist_key = ?6 AND track_key = ?7 AND credit = ?4)";
      const results = await db.batch([
        db
          .prepare(INSERT_CREDITS_SQL)
          .bind(JSON.stringify(creditPairs(credits.map((c) => c.credit)))),
        ...credits.flatMap(({ key: [artistKey, trackKey], track, credit, album, albumKey }) => {
          const artists = splitArtistCredit(credit);
          const song = [userId, artists[0], track, credit, JSON.stringify(artists)];
          return [
            db
              .prepare(
                `INSERT INTO track_credits (artist_key, track_key, credit, album_key)
                 SELECT ?6, ?7, ?4, CASE WHEN EXISTS (SELECT 1 FROM listens WHERE ${partial}) THEN NULL ELSE ?9 END
                 WHERE NOT EXISTS (SELECT 1 FROM listens WHERE ${partial})
                    OR ((EXISTS (SELECT 1 FROM listens WHERE ${partial} AND release_name = ?8)
                         OR NOT EXISTS (SELECT 1 FROM listens WHERE ${partial} AND release_name IS NOT NULL))
                        AND NOT EXISTS (SELECT 1 FROM track_names WHERE artist_key = ?6 AND track <> ?3
                          AND substr(track_key, 1, length(?7) + 5) IN (?7 || ' (fea', ?7 || ' [fea', ?7 || ' (ft.', ?7 || ' [ft.')))
                 ON CONFLICT (artist_key, track_key) DO UPDATE SET credit = excluded.credit, album_key = excluded.album_key`,
              )
              .bind(...song, artistKey, trackKey, album, albumKey),
            ...["listens", "loved_tracks", "obsessions", "obsession_history"].map((t) =>
              db
                .prepare(`UPDATE OR IGNORE ${t} SET artist_name = ?4 WHERE ${partial} AND ${known}`)
                .bind(...song, artistKey, trackKey),
            ),
            // A track loved under both credits stays loved once.
            db
              .prepare(`DELETE FROM loved_tracks WHERE ${partial} AND ${known}`)
              .bind(...song, artistKey, trackKey),
          ];
        }),
        db.prepare("UPDATE users SET data_version = data_version + 1 WHERE id = ?1").bind(userId),
        db
          .prepare(
            `SELECT n.artist_key, n.track_key, n.credit, n.album_key FROM json_each(?1) AS e
             JOIN track_credits AS n ON n.artist_key = json_extract(e.value, '$[0]') AND n.track_key = json_extract(e.value, '$[1]')`,
          )
          .bind(JSON.stringify(credits.map((c) => c.key))),
      ]);
      return creditsByKey(results.at(-1)?.results);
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
    async albumsOf(userId, tracks) {
      if (tracks.length === 0) return new Map();
      // Seeks (user_id, artist_name, ...) once per credit asked.
      const { results } = await db
        .prepare(
          `SELECT l.artist_name AS artist, l.track_name AS track, min(l.release_name) AS album
             FROM json_each(?2) AS e
             JOIN listens AS l ON l.user_id = ?1 AND l.artist_name = json_extract(e.value, '$[0]')
              AND l.track_name = json_extract(e.value, '$[1]')
            WHERE l.release_name IS NOT NULL
            GROUP BY l.artist_name, l.track_name HAVING count(DISTINCT l.release_name) = 1`,
        )
        .bind(userId, JSON.stringify(tracks))
        .all<{ artist: string; track: string; album: string }>();
      return new Map(results.map((r) => [`${r.artist}\u0000${r.track}`, r.album]));
    },
    async names(artists, albums, credits = [], tracks = [], songs = []) {
      if (![artists, albums, credits, tracks, songs].some((l) => l.length > 0))
        return {
          artists: new Map(),
          albums: new Map(),
          credits: new Map(),
          tracks: new Map(),
          songs: new Map(),
        };
      const [a, b, c, t] = [
        JSON.stringify(artists),
        JSON.stringify(albums),
        JSON.stringify(credits),
        JSON.stringify(tracks),
      ];
      // Record the new keys, then read every key back: one batch, so one round trip.
      const [, readArtists, , readAlbums, , readCredits, , readTracks, readSongs] = await db.batch([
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
        db
          .prepare(
            "INSERT OR IGNORE INTO track_names (artist_key, track_key, track) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?1)",
          )
          .bind(t),
        db
          .prepare(
            `SELECT n.artist_key, n.track_key, n.track FROM json_each(?1) AS e
             JOIN track_names AS n ON n.artist_key = json_extract(e.value, '$[0]') AND n.track_key = json_extract(e.value, '$[1]')`,
          )
          .bind(t),
        db
          .prepare(
            `SELECT n.artist_key, n.track_key, n.credit, n.album_key FROM json_each(?1) AS e
             JOIN track_credits AS n ON n.artist_key = json_extract(e.value, '$[0]') AND n.track_key = json_extract(e.value, '$[1]')`,
          )
          .bind(JSON.stringify(songs)),
      ]);
      return {
        songs: creditsByKey(readSongs?.results),
        tracks: new Map(
          (
            (readTracks?.results ?? []) as {
              artist_key: string;
              track_key: string;
              track: string;
            }[]
          ).map((r) => [`${r.artist_key}\u0000${r.track_key}`, r.track]),
        ),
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
