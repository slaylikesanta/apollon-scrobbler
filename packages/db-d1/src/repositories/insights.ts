/**
 * SQL for the extended statistics. Every method is one statement or one batch (one round trip), and every
 * statement is bounded by an index on (user_id, listened_at, ...) or (user_id, artist_name, listened_at).
 * Artist-level results count a joint credit ("A & B") for each artist it names (see ../artists.ts).
 *
 * Bound JS numbers can arrive as REAL, so offsets used in arithmetic are CAST to INTEGER: otherwise
 * `/ 86400` would not be an integer division.
 */
import type { InsightsRepository } from "@scrobbler/core";
import type { Bucket, EntityKey, InsightEntity } from "@scrobbler/types";
import {
  ALBUM_ARTIST,
  ALBUM_LISTENS,
  ARTIST,
  ARTIST_LISTENS,
  creditedTo,
  ledBy,
  VISIBLE,
} from "../artists.ts";
import type { D1Like } from "../d1.ts";

/** Local time of a listen, given the offset bound at `?${n}`. */
const local = (n: number) => `(listened_at + CAST(?${n} AS INTEGER))`;

function bucketExpr(bucket: Exclude<Bucket, "hour_weekday">, t: string): string {
  switch (bucket) {
    case "hour":
      return `(${t} / 3600) % 24`;
    case "weekday":
      // 1970-01-01 was a Thursday: +3 makes Monday 0.
      return `((${t} / 86400) + 3) % 7`;
    case "day":
      return `${t} / 86400`;
    case "week":
      return `((${t} / 86400) + 3) / 7`;
    case "month":
      return `strftime('%Y-%m', ${t}, 'unixepoch')`;
    case "year":
      return `strftime('%Y', ${t}, 'unixepoch')`;
  }
}

interface EntitySql {
  cols: string;
  from: string;
  group: string;
  filter: string;
}

const ENTITY: Record<InsightEntity, EntitySql> = {
  // A joint credit counts for each of its artists (see ../artists.ts).
  artists: {
    cols: `${ARTIST} AS artist_name, NULL AS track_name, NULL AS release_name`,
    from: ARTIST_LISTENS,
    group: ARTIST,
    filter: "",
  },
  // A track counts for its first credited artist, shown with its fullest credit.
  recordings: {
    cols: "max(artist_name) AS artist_name, track_name, max(release_name) AS release_name",
    from: ALBUM_LISTENS,
    group: `${ALBUM_ARTIST}, track_name`,
    filter: "",
  },
  // An album counts for its first credited artist, joint credits included.
  releases: {
    cols: `${ALBUM_ARTIST} AS artist_name, NULL AS track_name, release_name`,
    from: ALBUM_LISTENS,
    group: `${ALBUM_ARTIST}, release_name`,
    filter: " AND release_name IS NOT NULL",
  },
};

interface Row {
  artist_name: string;
  track_name: string | null;
  release_name: string | null;
  listen_count: number;
}

function toKey(r: Row) {
  return {
    artistName: r.artist_name,
    trackName: r.track_name ?? null,
    releaseName: r.release_name ?? null,
  };
}

/**
 * WHERE fragment for one artist / track / album, with its parameters appended to `params`. An artist
 * matches its own credit and the joint credits naming it; a track or an album, the credits its artist leads.
 */
function keyFilter(key: EntityKey, params: unknown[]): string {
  params.push(key.artistName);
  // An artist's listens include the credits naming them as a guest; a track or an album is its first artist's.
  const named = key.trackName || key.releaseName ? ledBy : creditedTo;
  let sql = ` AND ${named(params.length)}`;
  if (key.trackName) {
    params.push(key.trackName);
    sql += ` AND track_name = ?${params.length}`;
  }
  if (key.releaseName) {
    params.push(key.releaseName);
    sql += ` AND release_name = ?${params.length}`;
  }
  return sql;
}

const WINDOW = "user_id = ?1 AND listened_at BETWEEN ?2 AND ?3";
/** The window without hidden artists: for every result that names an artist, album or track. */
const NAMED = `${WINDOW} AND ${VISIBLE}`;

/** Duration of a listen in ms, as clients send it (ListenBrainz: duration_ms, or duration in seconds); NULL if absent. */
const DURATION_MS =
  "coalesce(json_extract(additional_info, '$.duration_ms'), json_extract(additional_info, '$.duration') * 1000)";

export function d1Insights(db: D1Like): InsightsRepository {
  const all = async <T>(sql: string, ...params: unknown[]) =>
    (
      await db
        .prepare(sql)
        .bind(...params)
        .all<T>()
    ).results;

  return {
    async listeningYears({ userId, utcOffsetSeconds }) {
      // Hops from the first listen of a year to the first one after that (local) year: one seek per year.
      const nextYear =
        "CAST(strftime('%s', strftime('%Y-01-01', first + CAST(?2 AS INTEGER), 'unixepoch'), '+1 year') AS INTEGER) - CAST(?2 AS INTEGER)";
      const rows = await all<{ year: number }>(
        `WITH RECURSIVE years(first) AS (
           SELECT (SELECT min(listened_at) FROM listens WHERE user_id = ?1)
           UNION ALL
           SELECT (SELECT min(listened_at) FROM listens WHERE user_id = ?1 AND listened_at >= ${nextYear})
           FROM years WHERE first IS NOT NULL
         )
         SELECT CAST(strftime('%Y', first + CAST(?2 AS INTEGER), 'unixepoch') AS INTEGER) AS year
         FROM years WHERE first IS NOT NULL ORDER BY year`,
        userId,
        utcOffsetSeconds,
      );
      return rows.map((r) => r.year);
    },

    async histogram({ userId, window, utcOffsetSeconds, bucket }) {
      const t = local(4);
      if (bucket === "hour_weekday") {
        const rows = await all<{ key: number; hour: number; listen_count: number }>(
          `SELECT ${bucketExpr("weekday", t)} AS key, ${bucketExpr("hour", t)} AS hour, count(*) AS listen_count
           FROM listens WHERE ${WINDOW} GROUP BY key, hour ORDER BY key, hour`,
          userId,
          window.fromTs,
          window.toTs,
          utcOffsetSeconds,
        );
        return rows.map((r) => ({ key: r.key, hour: r.hour, listenCount: r.listen_count }));
      }
      const rows = await all<{ key: number | string; listen_count: number }>(
        `SELECT ${bucketExpr(bucket, t)} AS key, count(*) AS listen_count FROM listens WHERE ${WINDOW} GROUP BY key ORDER BY key`,
        userId,
        window.fromTs,
        window.toTs,
        utcOffsetSeconds,
      );
      return rows.map((r) => ({ key: r.key, listenCount: r.listen_count }));
    },

    async sources({ userId, window, utcOffsetSeconds, artists }) {
      const origin = `json_extract(additional_info, '$.music_service') AS service,
                json_extract(additional_info, '$.music_service_name') AS service_name,
                json_extract(additional_info, '$.media_player') AS player`;
      const [counts, top] = await db.batch([
        db
          .prepare(
            // A plain total: hidden artists count, as in the other totals.
            `SELECT ${bucketExpr("year", local(4))} AS year, ${origin},
                json_extract(additional_info, '$.submission_client') AS client,
                count(*) AS listen_count
         FROM listens WHERE ${WINDOW} GROUP BY 1, 2, 3, 4, 5 ORDER BY 1`,
          )
          .bind(userId, window.fromTs, window.toTs, utcOffsetSeconds),
        db
          .prepare(
            // The first artists of each origin as written: ranked within it, not over the whole window.
            `WITH counted AS (
           SELECT ${origin}, ${ARTIST} AS artist_name, count(*) AS listen_count
           FROM ${ARTIST_LISTENS} WHERE ${NAMED} GROUP BY 1, 2, 3, 4
         )
         SELECT * FROM (
           SELECT *, row_number() OVER (
             PARTITION BY service, service_name, player ORDER BY listen_count DESC, artist_name
           ) AS place FROM counted
         ) WHERE place <= ?4 ORDER BY listen_count DESC, artist_name`,
          )
          .bind(userId, window.fromTs, window.toTs, artists),
      ]);
      type Origin = { service: string | null; service_name: string | null; player: string | null };
      const origins = (r: Origin) => ({
        service: r.service,
        serviceName: r.service_name,
        player: r.player,
      });
      return {
        counts: (
          (counts?.results ?? []) as (Origin & {
            year: string;
            client: string | null;
            listen_count: number;
          })[]
        ).map((r) => ({
          year: String(r.year),
          ...origins(r),
          client: r.client,
          listenCount: r.listen_count,
        })),
        artists: (
          (top?.results ?? []) as (Origin & { artist_name: string; listen_count: number })[]
        ).map((r) => ({ ...origins(r), artistName: r.artist_name, listenCount: r.listen_count })),
      };
    },

    async listeningDays({ userId, window, utcOffsetSeconds }) {
      const rows = await all<{ d: number }>(
        `SELECT DISTINCT ${local(4)} / 86400 AS d FROM listens WHERE ${WINDOW} ORDER BY d`,
        userId,
        window.fromTs,
        window.toTs,
        utcOffsetSeconds,
      );
      return rows.map((r) => r.d);
    },

    async duration({ userId, window }) {
      // Many players send no duration. A listen without one counts as long as the other listens of the
      // same track in the window, else as the window's average listen; never as nothing. Without any
      // duration in the window there is nothing to go on, and the total stays 0.
      const [row] = await all<{
        total: number | null;
        k: number | null;
        est: number | null;
        unknown: number | null;
      }>(
        `WITH t AS (
           SELECT count(*) AS n, count(d) AS k, sum(d) AS s
           FROM (SELECT ${ALBUM_ARTIST} AS lead, track_name, ${DURATION_MS} AS d FROM ${ALBUM_LISTENS} WHERE ${WINDOW})
           GROUP BY lead, track_name
         )
         SELECT sum(s) AS total, sum(k) AS k,
                sum(CASE WHEN k > 0 THEN (n - k) * s / k ELSE 0 END) AS est,
                sum(CASE WHEN k = 0 THEN n ELSE 0 END) AS unknown
         FROM t`,
        userId,
        window.fromTs,
        window.toTs,
      );
      const measured = row?.total ?? 0;
      const k = row?.k ?? 0;
      const average = k > 0 ? measured / k : 0;
      return {
        totalMs: Math.round(measured + (row?.est ?? 0) + (row?.unknown ?? 0) * average),
        listensWithDuration: k,
      };
    },

    async discoveries({ userId, window, entity, limit, offset = 0 }) {
      // Counts are listens within the window. Artists: the artists of the window that have no earlier listen,
      // each checked by an index seek ((user_id, artist_name, listened_at), joint credits included), so only
      // the window is read. Tracks and albums have no index with their name: one pass over the history wins
      // there (measured on a 95k-listen history: the per-candidate check read more rows than the pass).
      // Names decide between equal counts and times, so pages never overlap.
      const sql =
        entity === "artists"
          ? `WITH cand AS (
               SELECT ${ARTIST} AS artist_name, NULL AS track_name, NULL AS release_name,
                      min(listened_at) AS first, count(*) AS listen_count
               FROM ${ARTIST_LISTENS} WHERE ${NAMED} GROUP BY ${ARTIST}
             ),
             firsts AS MATERIALIZED (
               SELECT * FROM cand c WHERE NOT EXISTS (
                 SELECT 1 FROM listens l WHERE l.user_id = ?1 AND l.listened_at < ?2
                   AND l.artist_name IN (SELECT c.artist_name UNION SELECT credit FROM artist_credits WHERE artist = c.artist_name)
               )
             )
             SELECT *, (SELECT count(*) FROM firsts) AS total
             FROM firsts ORDER BY listen_count DESC, first, artist_name, track_name, release_name LIMIT ?4 OFFSET ?5`
          : `WITH firsts AS MATERIALIZED (
               SELECT ${ENTITY[entity].cols}, min(listened_at) AS first,
                      sum(listened_at BETWEEN ?2 AND ?3) AS listen_count
               FROM ${ENTITY[entity].from} WHERE user_id = ?1 AND ${VISIBLE}${ENTITY[entity].filter} GROUP BY ${ENTITY[entity].group}
               HAVING first BETWEEN ?2 AND ?3
             )
             SELECT *, (SELECT count(*) FROM firsts) AS total
             FROM firsts ORDER BY listen_count DESC, first, artist_name, track_name, release_name LIMIT ?4 OFFSET ?5`;
      const rows = await all<Row & { first: number; total: number }>(
        sql,
        userId,
        window.fromTs,
        window.toTs,
        limit,
        offset,
      );
      return {
        total: rows[0]?.total ?? 0,
        items: rows.map((r) => ({
          ...toKey(r),
          listenCount: r.listen_count,
          firstListenedAt: r.first,
        })),
      };
    },

    async firstListenedAt(userId) {
      // min() over the (user_id, listened_at) index prefix: one seek.
      const [row] = await all<{ first: number | null }>(
        "SELECT min(listened_at) AS first FROM listens WHERE user_id = ?1",
        userId,
      );
      return row?.first ?? null;
    },

    async ranking({ userId, window, entity, limit, offset = 0 }) {
      const e = ENTITY[entity];
      const rows = await all<Row & { ms: number | null; total: number }>(
        // Ranked by listening time, as the year in review shows it: a few long tracks can outweigh
        // many short ones. A listen without a duration counts as the entity's average listen, else
        // as the window's (see duration); listens decide between equal times.
        `SELECT ${e.cols}, count(*) AS listen_count,
                coalesce(sum(d), 0) + (count(*) - count(d)) * coalesce(
                  sum(d) / count(d),
                  sum(sum(d)) OVER () / sum(count(d)) OVER (),
                  0
                ) AS ms,
                count(*) OVER () AS total
         FROM (SELECT *, ${DURATION_MS} * 1.0 AS d FROM ${e.from} WHERE ${NAMED}${e.filter})
         GROUP BY ${e.group}
         ORDER BY ms DESC, listen_count DESC, ${e.group} LIMIT ?4 OFFSET ?5`,
        userId,
        window.fromTs,
        window.toTs,
        limit,
        offset,
      );
      return {
        total: rows[0]?.total ?? 0,
        items: rows.map((r) => ({
          ...toKey(r),
          listenCount: r.listen_count,
          listeningTimeMs: Math.round(r.ms ?? 0),
        })),
      };
    },

    async forgotten({ userId, entity, before, minListens, limit }) {
      const e = ENTITY[entity];
      const rows = await all<Row & { last: number }>(
        `SELECT ${e.cols}, count(*) AS listen_count, max(listened_at) AS last
         FROM ${e.from} WHERE user_id = ?1 AND ${VISIBLE}${e.filter} GROUP BY ${e.group}
         HAVING last < ?2 AND listen_count >= ?3 ORDER BY listen_count DESC LIMIT ?4`,
        userId,
        before,
        minListens,
        limit,
      );
      return rows.map((r) => ({
        ...toKey(r),
        listenCount: r.listen_count,
        lastListenedAt: r.last,
      }));
    },

    async lostArtists({ userId, before, minListens }) {
      // One pass over the history's index, then two seeks per artist found for the titles.
      const track = (time: string) =>
        `(SELECT track_name FROM listens WHERE user_id = ?1 AND listened_at = lost.${time} AND ${VISIBLE}
            AND artist_name IN (SELECT lost.artist_name UNION SELECT credit FROM artist_credits WHERE artist = lost.artist_name)
          ORDER BY track_name LIMIT 1)`;
      const rows = await all<{
        artist_name: string;
        listen_count: number;
        first: number;
        last: number;
        first_track: string;
        last_track: string;
      }>(
        `WITH lost AS MATERIALIZED (
           SELECT ${ARTIST} AS artist_name, count(*) AS listen_count, min(listened_at) AS first, max(listened_at) AS last
           FROM ${ARTIST_LISTENS} WHERE user_id = ?1 AND ${VISIBLE} GROUP BY ${ARTIST}
           HAVING last < ?2 AND listen_count >= ?3
         )
         SELECT *, ${track("first")} AS first_track, ${track("last")} AS last_track
         FROM lost ORDER BY listen_count DESC, artist_name`,
        userId,
        before,
        minListens,
      );
      return rows.map((r) => ({
        artistName: r.artist_name,
        listenCount: r.listen_count,
        firstListenedAt: r.first,
        firstTrack: r.first_track,
        lastListenedAt: r.last,
        lastTrack: r.last_track,
      }));
    },

    async compare({ userId, entity, current, previous, limit, order }) {
      const e = ENTITY[entity];
      const by = {
        rising: "change DESC, cur DESC",
        falling: "change ASC, prev DESC",
        current: "cur DESC, change DESC",
      }[order];
      const rows = await all<Row & { cur: number; prev: number; change: number }>(
        `SELECT ${e.cols}, sum(listened_at >= ?4) AS cur, sum(listened_at <= ?3) AS prev,
                sum(listened_at >= ?4) - sum(listened_at <= ?3) AS change, 0 AS listen_count
         FROM ${e.from} WHERE user_id = ?1 AND listened_at BETWEEN ?2 AND ?5 AND ${VISIBLE}${e.filter}
         GROUP BY ${e.group} ORDER BY ${by}, ${e.group} LIMIT ?6`,
        userId,
        previous.fromTs,
        previous.toTs,
        current.fromTs,
        current.toTs,
        limit,
      );
      return rows.map((r) => ({ ...toKey(r), current: r.cur, previous: r.prev, change: r.change }));
    },

    async oneShots({ userId, window, limit }) {
      const rows = await all<Row & { last: number; total: number }>(
        `WITH t AS (
           SELECT max(artist_name) AS artist_name, track_name, max(release_name) AS release_name, count(*) AS listen_count, max(listened_at) AS last
           FROM ${ALBUM_LISTENS} WHERE ${NAMED} GROUP BY ${ALBUM_ARTIST}, track_name
         )
         SELECT *, (SELECT count(*) FROM t WHERE listen_count = 1) AS total
         FROM t WHERE listen_count = 1 ORDER BY last DESC LIMIT ?4`,
        userId,
        window.fromTs,
        window.toTs,
        limit,
      );
      return {
        total: rows[0]?.total ?? 0,
        items: rows.map((r) => ({ ...toKey(r), listenCount: 1 })),
      };
    },

    async entity({ userId, window, key }) {
      const params: unknown[] = [userId, window.fromTs, window.toTs];
      const filter = keyFilter(key, params);
      const [row] = await all<{
        n: number;
        credit: string;
        album: string | null;
        first: number | null;
        last: number | null;
      }>(
        // The credits this artist leads come first: a homonym they are only a guest of does not name the page.
        `SELECT count(*) AS n, coalesce(max(CASE WHEN ${ALBUM_ARTIST} = ?4 THEN artist_name END), max(artist_name)) AS credit, max(release_name) AS album, min(listened_at) AS first, max(listened_at) AS last FROM ${ALBUM_LISTENS} WHERE ${NAMED}${filter}`,
        ...params,
      );
      if (!row || row.n === 0) return null;
      return {
        credit: row.credit,
        album: row.album,
        listenCount: row.n,
        firstListenedAt: row.first,
        lastListenedAt: row.last,
      };
    },

    async albumTracks({ userId, window, key }) {
      const params: unknown[] = [userId, window.fromTs, window.toTs];
      const filter = keyFilter(key, params);
      const rows = await all<{ track_name: string; n: number; first: number; last: number }>(
        `SELECT track_name, count(*) AS n, min(listened_at) AS first, max(listened_at) AS last
         FROM listens WHERE ${NAMED}${filter} GROUP BY track_name ORDER BY n DESC, track_name`,
        ...params,
      );
      return rows.map((r) => ({
        trackName: r.track_name,
        listenCount: r.n,
        firstListenedAt: r.first,
        lastListenedAt: r.last,
      }));
    },

    async timeline({ userId, window, utcOffsetSeconds, key, bucket }) {
      const params: unknown[] = [userId, window.fromTs, window.toTs, utcOffsetSeconds];
      const filter = key ? ` AND ${VISIBLE}${keyFilter(key, params)}` : "";
      const rows = await all<{ key: number | string; listen_count: number }>(
        `SELECT ${bucketExpr(bucket, local(4))} AS key, count(*) AS listen_count
         FROM listens WHERE ${WINDOW}${filter} GROUP BY key ORDER BY key`,
        ...params,
      );
      return rows.map((r) => ({ key: r.key, listenCount: r.listen_count }));
    },

    async chart({ userId, window, utcOffsetSeconds, entity, bucket, limit }) {
      const e = ENTITY[entity];
      const period = bucketExpr(bucket, local(4));
      const rows = await all<Row & { period: number | string; rk: number }>(
        `SELECT * FROM (
           SELECT ${period} AS period, ${e.cols}, count(*) AS listen_count,
                  row_number() OVER (PARTITION BY ${period} ORDER BY count(*) DESC, ${e.group}) AS rk
           FROM ${e.from} WHERE ${NAMED}${e.filter} GROUP BY period, ${e.group}
         ) WHERE rk <= ?5 ORDER BY period, rk`,
        userId,
        window.fromTs,
        window.toTs,
        utcOffsetSeconds,
        limit,
      );
      return rows.map((r) => ({
        ...toKey(r),
        period: String(r.period),
        rank: r.rk,
        listenCount: r.listen_count,
      }));
    },

    async diversity({ userId, window }) {
      const [row] = await all<{
        listens: number | null;
        artists: number;
        top10: number | null;
        top: number | null;
      }>(
        // Artists count joint credits once per artist; the listen total counts each listen once.
        `WITH a AS (SELECT ${ARTIST} AS who, count(*) AS c FROM ${ARTIST_LISTENS} WHERE ${NAMED} GROUP BY who)
         SELECT (SELECT count(*) FROM listens WHERE ${WINDOW}) AS listens, (SELECT count(*) FROM a) AS artists,
                (SELECT sum(c) FROM (SELECT c FROM a ORDER BY c DESC LIMIT 10)) AS top10,
                (SELECT max(c) FROM a) AS top`,
        userId,
        window.fromTs,
        window.toTs,
      );
      return {
        listenCount: row?.listens ?? 0,
        artistCount: row?.artists ?? 0,
        top10ArtistListens: row?.top10 ?? 0,
        topArtistListens: row?.top ?? 0,
      };
    },

    async albumRuns({ userId, window, gapSeconds, minTracks, limit }) {
      // A run breaks on a different album (or no album) or on a silence longer than the gap.
      const rows = await all<{
        artist_name: string;
        release_name: string;
        release_mbid: string | null;
        tracks: number;
        n: number;
        a: number;
        b: number;
        total: number;
      }>(
        `WITH o AS (
           SELECT listened_at, id, artist_name, release_name, release_mbid, track_name,
                  CASE WHEN release_name IS NOT NULL
                        AND release_name = lag(release_name) OVER w AND artist_name = lag(artist_name) OVER w
                        AND listened_at - lag(listened_at) OVER w <= CAST(?4 AS INTEGER)
                       THEN 0 ELSE 1 END AS brk
           FROM listens WHERE ${WINDOW} WINDOW w AS (ORDER BY listened_at, id)
         ),
         r AS (SELECT *, sum(brk) OVER (ORDER BY listened_at, id ROWS UNBOUNDED PRECEDING) AS run FROM o),
         runs AS (
           SELECT artist_name, release_name, max(release_mbid) AS release_mbid, count(DISTINCT track_name) AS tracks,
                  count(*) AS n, min(listened_at) AS a, max(listened_at) AS b
           FROM r WHERE release_name IS NOT NULL AND ${VISIBLE} GROUP BY run HAVING tracks >= CAST(?5 AS INTEGER)
         )
         SELECT *, (SELECT count(*) FROM runs) AS total FROM runs ORDER BY tracks DESC, b DESC LIMIT ?6`,
        userId,
        window.fromTs,
        window.toTs,
        gapSeconds,
        minTracks,
        limit,
      );
      return {
        total: rows[0]?.total ?? 0,
        items: rows.map((r) => ({
          artistName: r.artist_name,
          releaseName: r.release_name,
          releaseMbid: r.release_mbid,
          trackCount: r.tracks,
          listenCount: r.n,
          startedAt: r.a,
          endedAt: r.b,
        })),
      };
    },

    async sessions({ userId, window, gapSeconds }) {
      const [row] = await all<{
        cnt: number;
        avg_n: number | null;
        avg_d: number | null;
        n: number | null;
        a: number | null;
        b: number | null;
      }>(
        `WITH g AS (
           SELECT listened_at, id,
                  CASE WHEN lag(listened_at) OVER w IS NULL OR listened_at - lag(listened_at) OVER w > CAST(?4 AS INTEGER) THEN 1 ELSE 0 END AS starts
           FROM listens WHERE ${WINDOW} WINDOW w AS (ORDER BY listened_at, id)
         ),
         s AS (SELECT listened_at, sum(starts) OVER (ORDER BY listened_at, id ROWS UNBOUNDED PRECEDING) AS sid FROM g),
         agg AS (SELECT sid, count(*) AS n, min(listened_at) AS a, max(listened_at) AS b FROM s GROUP BY sid)
         SELECT (SELECT count(*) FROM agg) AS cnt, (SELECT avg(n) FROM agg) AS avg_n, (SELECT avg(b - a) FROM agg) AS avg_d,
                n, a, b
         FROM (SELECT 1) LEFT JOIN (SELECT n, a, b FROM agg ORDER BY n DESC, b - a DESC LIMIT 1) ON 1`,
        userId,
        window.fromTs,
        window.toTs,
        gapSeconds,
      );
      return {
        sessionCount: row?.cnt ?? 0,
        averageListens: Math.round((row?.avg_n ?? 0) * 10) / 10,
        averageDurationSeconds: Math.round(row?.avg_d ?? 0),
        longest: row?.n ? { listenCount: row.n, startedAt: row.a!, endedAt: row.b! } : null,
      };
    },

    async repeats({ userId, window, limit }) {
      const rows = await all<{ artist_name: string; track_name: string; n: number; start: number }>(
        `WITH o AS (
           SELECT listened_at, id, artist_name, track_name,
                  CASE WHEN artist_name = lag(artist_name) OVER w AND track_name = lag(track_name) OVER w THEN 0 ELSE 1 END AS brk
           FROM listens WHERE ${WINDOW} WINDOW w AS (ORDER BY listened_at, id)
         ),
         r AS (SELECT *, sum(brk) OVER (ORDER BY listened_at, id ROWS UNBOUNDED PRECEDING) AS run FROM o),
         runs AS (SELECT artist_name, track_name, count(*) AS n, min(listened_at) AS start FROM r WHERE ${VISIBLE} GROUP BY run HAVING n >= 2),
         best AS (SELECT *, row_number() OVER (PARTITION BY artist_name, track_name ORDER BY n DESC, start) AS rn FROM runs)
         SELECT artist_name, track_name, n, start FROM best WHERE rn = 1 ORDER BY n DESC, start DESC LIMIT ?4`,
        userId,
        window.fromTs,
        window.toTs,
        limit,
      );
      return rows.map((r) => ({
        artistName: r.artist_name,
        trackName: r.track_name,
        longestRun: r.n,
        startedAt: r.start,
      }));
    },

    async milestones({ userId, ns }) {
      if (ns.length === 0) return [];
      const results = await db.batch(
        ns.map((n) =>
          db
            .prepare(
              // The n-th listen stays the n-th; when it is a hidden artist's, the milestone is left out.
              `SELECT * FROM (SELECT listened_at, artist_name, track_name, release_name FROM listens WHERE user_id = ?1 ORDER BY listened_at, id LIMIT 1 OFFSET ?2) WHERE ${VISIBLE}`,
            )
            .bind(userId, n - 1),
        ),
      );
      return ns.flatMap((n, i) => {
        const r = results[i]?.results[0] as
          | {
              listened_at: number;
              artist_name: string;
              track_name: string;
              release_name: string | null;
            }
          | undefined;
        return r
          ? [
              {
                n,
                listenedAt: r.listened_at,
                artistName: r.artist_name,
                trackName: r.track_name,
                releaseName: r.release_name,
              },
            ]
          : [];
      });
    },

    async topInWindows({ userId, windows, limit }) {
      if (windows.length === 0) return [];
      const results = await db.batch(
        windows.map((w) =>
          db
            .prepare(
              `SELECT max(artist_name) AS artist_name, track_name, max(release_name) AS release_name, count(*) AS listen_count, sum(count(*)) OVER () AS total
               FROM ${ALBUM_LISTENS} WHERE ${NAMED} GROUP BY ${ALBUM_ARTIST}, track_name ORDER BY listen_count DESC, artist_name LIMIT ?4`,
            )
            .bind(userId, w.fromTs, w.toTs, limit),
        ),
      );
      return results.map((res) => {
        const rows = res.results as (Row & { total: number })[];
        return {
          listenCount: rows[0]?.total ?? 0,
          items: rows.map((r) => ({ ...toKey(r), listenCount: r.listen_count })),
        };
      });
    },
  };
}
