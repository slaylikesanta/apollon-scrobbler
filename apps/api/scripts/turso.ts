/**
 * Turso maintenance, run from a machine (not the Worker). Reads TURSO_DATABASE_URL and TURSO_AUTH_TOKEN
 * from the environment or from apps/api/.env.turso (git-ignored, see .env.turso.example).
 *
 *   vpx scripts/turso.ts migrate              apply pending migrations (packages/db-d1/migrations)
 *   vpx scripts/turso.ts status               applied / pending migrations and row counts
 *   vpx scripts/turso.ts import <dump.sql>    run a data-only SQL dump (e.g. from `wrangler d1 export --no-schema`)
 *   vpx scripts/turso.ts backfill-credits [--rebuild]  fill artist_credits from the listens already stored
 *                                                       (--rebuild: drop it first, after a change to the split rules)
 *   vpx scripts/turso.ts merge-artist <from> <to>          rename an artist everywhere (and remember the alias)
 *   vpx scripts/turso.ts merge-album <artist> <from> <to>  rename one artist's album everywhere
 *   vpx scripts/turso.ts dedupe-albums [--apply]          list (then, with --apply, merge) the editions and
 *                                                          spellings of each album under its fullest edition, and
 *                                                          record every album's name (album_names)
 *   vpx scripts/turso.ts dedupe-artists [--apply]         list (then, with --apply, merge) artists stored under
 *                                                          several names (featured artists of joint credits too),
 *                                                          and record every artist's spelling key
 *   vpx scripts/turso.ts dedupe-tracks [--apply]          list (then, with --apply, merge) the capitalisations of
 *                                                          each track title under the one with the most capitals, and
 *                                                          record every title's spelling (track_names)
 *   vpx scripts/turso.ts dedupe-guests [--apply] [--also "<credit> — <title>"]...
 *                                                          list (then, with --apply, complete) listens naming fewer
 *                                                          artists than their track's fullest credit, and record that
 *                                                          credit (track_credits); --also takes one left out
 *   vpx scripts/turso.ts dedupe-credit-order [--apply]    list (then, with --apply, merge) joint credits stored in
 *                                                          several orders under the most-listened one, and record
 *                                                          every joint credit's order (credit_orders)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@libsql/client";
import {
  albumKey,
  albumNamedAfter,
  artistKey,
  creditKey,
  creditPairs,
  isLatinOnly,
  isNativeOnly,
  pickAlbum,
  isPlainTitle,
  namesMore,
  pickTrack,
  splitArtistCredit,
  titleGuests,
  trackKey,
  type AlbumVariant,
} from "@scrobbler/core";
import { MIGRATIONS_DIR } from "@scrobbler/db-d1/testing";

const root = fileURLToPath(new URL("..", import.meta.url));
const envFile = join(root, ".env.turso");
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m?.[1] && !line.trimStart().startsWith("#") && process.env[m[1]] === undefined)
      process.env[m[1]] = m[2];
  }
}
const url = process.env.TURSO_DATABASE_URL;
if (!url) {
  console.error(
    "Missing TURSO_DATABASE_URL (and TURSO_AUTH_TOKEN): set them in apps/api/.env.turso.",
  );
  process.exit(1);
}
const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN, intMode: "number" });

/** Tables in foreign-key order (parents first), for imports and counts. */
const TABLES = [
  "user",
  "session",
  "account",
  "verification",
  "apikey",
  "users",
  "listens",
  "playing_now",
  "latest_imports",
  "artist_credits",
  "loved_tracks",
  "obsessions",
];

async function applied(): Promise<Set<string>> {
  await db.execute(
    "CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL) STRICT",
  );
  const rs = await db.execute("SELECT name FROM _migrations");
  return new Set(rs.rows.map((r) => r.name as string));
}

function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
}

async function migrate() {
  const done = await applied();
  const pending = migrationFiles().filter((f) => !done.has(f));
  for (const file of pending) {
    const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
    // One migration = one transaction: its statements and its bookkeeping row commit together.
    const tx = await db.transaction("write");
    try {
      await tx.executeMultiple(sql);
      await tx.execute({
        sql: "INSERT INTO _migrations (name, applied_at) VALUES (?, ?)",
        args: [file, Math.floor(Date.now() / 1000)],
      });
      await tx.commit();
      console.log(`applied ${file}`);
    } catch (e) {
      await tx.rollback();
      throw e;
    }
  }
  if (pending.length === 0) console.log("No migrations to apply.");
}

async function counts() {
  // count(*) reads every row: fine for an occasional check, never in the API.
  const rs = await db.batch(
    TABLES.map((t) => `SELECT '${t}' AS t, count(*) AS n FROM "${t}"`),
    "read",
  );
  for (const r of rs)
    console.log(
      `${((r.rows[0]?.t as string | undefined) ?? "").padEnd(16)} ${(r.rows[0]?.n as number | undefined) ?? 0}`,
    );
}

async function status() {
  const done = await applied();
  for (const f of migrationFiles()) console.log(`${done.has(f) ? "applied" : "PENDING"}  ${f}`);
  await counts();
}

async function importDump(path: string) {
  const sql = readFileSync(path, "utf8")
    .split("\n")
    // D1 exports may carry PRAGMAs and the D1 bookkeeping tables: keep only rows of our tables.
    .filter(
      (line) =>
        /^INSERT INTO "?(\w+)"?/.test(line) &&
        TABLES.includes(/^INSERT INTO "?(\w+)"?/.exec(line)![1]!),
    )
    .join("\n");
  const statements = sql.split("\n").filter(Boolean).length;
  const tx = await db.transaction("write");
  try {
    await tx.executeMultiple(sql);
    await tx.commit();
  } catch (e) {
    await tx.rollback();
    throw e;
  }
  console.log(`imported ${statements} rows from ${path}`);
  await counts();
}

async function backfillCredits(rebuild: boolean) {
  // Reads each distinct credit once through the (user_id, artist_name, ...) index.
  const rs = await db.execute("SELECT DISTINCT artist_name FROM listens");
  const pairs = creditPairs(rs.rows.map((r) => r.artist_name as string));
  console.log(`${rs.rows.length} credits, ${pairs.length} (credit, artist) pairs to record.`);
  // artist_credits is derived from the credits, so rebuilding it loses nothing.
  await db.batch(
    [
      ...(rebuild ? ["DELETE FROM artist_credits"] : []),
      {
        sql: "INSERT OR IGNORE INTO artist_credits (credit, artist, pos) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?)",
        args: [JSON.stringify(pairs)],
      },
      "UPDATE users SET data_version = data_version + 1",
    ],
    "write",
  );
  console.log("Done.");
}

/** Renames, never deletes: a listen that would collide with one already under the new name is reported. */
async function mergeArtist(from: string, to: string) {
  const rs = await db.batch(
    [
      {
        sql: "UPDATE OR IGNORE listens SET artist_name = ?2 WHERE artist_name = ?1",
        args: [from, to],
      },
      {
        sql: "UPDATE OR IGNORE loved_tracks SET artist_name = ?2 WHERE artist_name = ?1",
        args: [from, to],
      },
      { sql: "UPDATE obsessions SET artist_name = ?2 WHERE artist_name = ?1", args: [from, to] },
      {
        sql: "UPDATE OR REPLACE artist_choices SET artist = ?2 WHERE artist = ?1",
        args: [from, to],
      },
      {
        sql: "INSERT OR IGNORE INTO artist_aliases (alias, artist) VALUES (?1, ?2)",
        args: [from, to],
      },
      { sql: "SELECT count(*) AS n FROM listens WHERE artist_name = ?1", args: [from] },
    ],
    "write",
  );
  console.log(
    `listens moved: ${rs[0]?.rowsAffected}, loved: ${rs[1]?.rowsAffected}, obsessions: ${rs[2]?.rowsAffected}`,
  );
  console.log(
    `left under "${from}" (duplicates of a listen already under "${to}"): ${rs[5]?.rows[0]?.n as number}`,
  );
}

async function mergeAlbum(artist: string, from: string, to: string) {
  const rs = await db.batch(
    [
      {
        sql: "UPDATE OR IGNORE listens SET release_name = ?3 WHERE artist_name = ?1 AND release_name = ?2",
        args: [artist, from, to],
      },
      {
        sql: "UPDATE loved_tracks SET release_name = ?3 WHERE artist_name = ?1 AND release_name = ?2",
        args: [artist, from, to],
      },
      {
        sql: "UPDATE obsessions SET release_name = ?3 WHERE artist_name = ?1 AND release_name = ?2",
        args: [artist, from, to],
      },
      { sql: "UPDATE users SET data_version = data_version + 1", args: [] },
    ],
    "write",
  );
  console.log(
    `listens moved: ${rs[0]?.rowsAffected}, loved: ${rs[1]?.rowsAffected}, obsessions: ${rs[2]?.rowsAffected}`,
  );
}

/**
 * Every edition and spelling of an album under one name: per user, per first credited artist (so the joint credits
 * of an album join it) and per `albumKey`, the names found are replaced by `pickAlbum`'s (the fullest edition), and
 * every album's name is recorded in album_names so new listens join it. Dry run unless `apply`; applying first
 * writes every affected row to ~/stunning-winner-backups. Listens keep their release MBID.
 */
async function dedupeAlbums(apply: boolean) {
  // Full scan: an occasional maintenance read, never in the API.
  const rs = await db.execute(
    `SELECT user_id, artist_name, release_name, count(DISTINCT track_name) AS tracks, count(*) AS listens
     FROM listens WHERE release_name IS NOT NULL GROUP BY user_id, artist_name, release_name`,
  );
  type Row = { user: number; artist: string; album: string; tracks: number; listens: number };
  type Group = { user: number; artistKey: string; albumKey: string; rows: Row[] };
  const groups = new Map<string, Group>();
  for (const r of rs.rows) {
    const row: Row = {
      user: r.user_id as number,
      artist: r.artist_name as string,
      album: r.release_name as string,
      tracks: r.tracks as number,
      listens: r.listens as number,
    };
    const aKey = artistKey(splitArtistCredit(row.artist)[0] ?? row.artist);
    const kKey = albumKey(row.album);
    const id = `${row.user}\u0000${aKey}\u0000${kKey}`;
    const g = groups.get(id) ?? { user: row.user, artistKey: aKey, albumKey: kKey, rows: [] };
    g.rows.push(row);
    groups.set(id, g);
  }
  const moves: { user: number; artist: string; from: string; to: string; listens: number }[] = [];
  const names: [string, string, string][] = [];
  const merged: { to: string; from: string[]; listens: number }[] = [];
  for (const g of groups.values()) {
    const variants = new Map<string, AlbumVariant>();
    for (const r of g.rows) {
      const v = variants.get(r.album) ?? { name: r.album, tracks: 0, listens: 0 };
      v.tracks += r.tracks;
      v.listens += r.listens;
      variants.set(r.album, v);
    }
    const to = pickAlbum([...variants.values()]);
    names.push([g.artistKey, g.albumKey, to]);
    for (const r of g.rows)
      if (r.album !== to)
        moves.push({ user: r.user, artist: r.artist, from: r.album, to, listens: r.listens });
    if (variants.size > 1 || !variants.has(to))
      merged.push({
        to: `${g.rows[0]!.artist.split(/,|&| feat/i)[0]!.trim()} — ${to}`,
        from: [...variants.keys()].filter((n) => n !== to),
        listens: g.rows.reduce((n, r) => n + r.listens, 0),
      });
  }
  merged.sort((a, b) => b.listens - a.listens);
  for (const m of merged)
    console.log(`${m.to}  ⟵  ${m.from.map((f) => `"${f}"`).join(", ")}  (${m.listens} listens)`);
  console.log(
    `${merged.length} album(s) gather ${moves.length} (credit, name) pair(s); ${names.length} album names to record.`,
  );
  if (!apply) return console.log("Dry run: add --apply.");

  const backup = await db.batch(
    ["listens", "loved_tracks", "obsessions", "obsession_history"].map((t) => ({
      sql: `SELECT '${t}' AS _table, * FROM ${t} WHERE (user_id, artist_name, release_name) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?1))`,
      args: [JSON.stringify(moves.map((m) => [m.user, m.artist, m.from]))],
    })),
    "read",
  );
  const dir = join(homedir(), "stunning-winner-backups");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `albums-dedupe-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify({ moves, rows: backup.flatMap((b) => b.rows) }, null, 1));
  console.log(`backup: ${file}`);

  const out = await db.batch(
    [
      ...moves.flatMap((m) =>
        ["listens", "loved_tracks", "obsessions", "obsession_history"].map((t) => ({
          sql: `UPDATE ${t} SET release_name = ? WHERE user_id = ? AND artist_name = ? AND release_name = ?`,
          args: [m.to, m.user, m.artist, m.from],
        })),
      ),
      {
        sql: "INSERT OR REPLACE INTO album_names (artist_key, album_key, album) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?1)",
        args: [JSON.stringify(names)],
      },
      "UPDATE users SET data_version = data_version + 1",
    ],
    "write",
  );
  const moved = moves.reduce((n, _, i) => n + (out[i * 4]?.rowsAffected ?? 0), 0);
  console.log(`listens renamed: ${moved}, album names recorded: ${out.at(-2)!.rowsAffected}`);
}

/**
 * Artists stored under several names before the ingest rules joined them. Names are grouped when they
 * - share a spelling key ("Despo' Rutti" / "Despo Rutti", "gfriend" / "GFRIEND"),
 * - are a learned alias of each other (artist_aliases),
 * - carry the same single MusicBrainz artist id,
 * - or are a native-script name ("여자친구") whose releases title only one Latin-script artist's albums
 *   ("여자친구 The 7th Mini Album" by GFRIEND).
 * Each group keeps its most-listened name (ties: the Latin one, then the one with more capitals). Dry run unless `apply`; applying first writes
 * every affected row to ~/stunning-winner-backups, then repoints listens, loved tracks, obsessions and their
 * history, joint credits and aliases, remembers the old names as aliases, and records the spelling key of
 * every artist so new listens join the kept name.
 */
async function dedupeArtists(apply: boolean) {
  // Full scans: an occasional maintenance read, never in the API.
  const [names, albums, mbids, aliasRows] = await db.batch(
    [
      "SELECT artist_name AS name, count(*) AS n FROM listens GROUP BY artist_name",
      "SELECT DISTINCT artist_name AS artist, release_name AS album FROM listens WHERE release_name IS NOT NULL",
      "SELECT DISTINCT artist_name AS artist, artist_mbids AS mbids FROM listens WHERE artist_mbids IS NOT NULL",
      "SELECT alias, artist FROM artist_aliases",
    ],
    "read",
  );
  const count = new Map(names!.rows.map((r) => [r.name as string, r.n as number]));
  // The artists named inside joint credits ("Fufu" in "Fufu & Tale$") are artists too: they join the same groups,
  // and every name counts the listens it is credited on.
  const joint = new Map<string, string[]>();
  for (const r of names!.rows) {
    const parts = splitArtistCredit(r.name as string);
    if (parts.length < 2) continue;
    joint.set(r.name as string, parts);
    for (const p of parts) count.set(p, (count.get(p) ?? 0) + (r.n as number));
  }
  const parent = new Map<string, string>([...count.keys()].map((n) => [n, n]));
  const reasons = new Map<string, Set<string>>();
  const find = (n: string): string => {
    const p = parent.get(n)!;
    return p === n ? n : find(p);
  };
  const unite = (a: string, b: string, why: string) => {
    if (!count.has(a) || !count.has(b) || a === b) return;
    const [ra, rb] = [find(a), find(b)];
    if (ra !== rb) parent.set(ra, rb);
    for (const n of [a, b]) reasons.set(n, (reasons.get(n) ?? new Set()).add(why));
  };

  const byKey = new Map<string, string>();
  for (const n of count.keys()) {
    const k = artistKey(n);
    if (byKey.has(k)) unite(n, byKey.get(k)!, "spelling");
    else byKey.set(k, n);
  }
  for (const r of aliasRows!.rows) unite(r.alias as string, r.artist as string, "alias");
  const byMbid = new Map<string, string>();
  for (const r of mbids!.rows) {
    const ids = JSON.parse(r.mbids as string) as string[];
    if (ids.length !== 1) continue;
    const other = byMbid.get(ids[0]!);
    if (other) unite(r.artist as string, other, "MusicBrainz id");
    else byMbid.set(ids[0]!, r.artist as string);
  }
  for (const n of count.keys()) {
    if (!isNativeOnly(n)) continue;
    const latin = new Set(
      albums!.rows
        .filter((r) => r.artist !== n && isLatinOnly(r.artist as string))
        .filter((r) => albumNamedAfter(r.album as string, n))
        .map((r) => r.artist as string),
    );
    if (latin.size === 1) unite(n, [...latin][0]!, "album titles");
  }

  const groups = new Map<string, string[]>();
  for (const n of count.keys()) groups.set(find(n), [...(groups.get(find(n)) ?? []), n]);
  // Most listens; on a tie the Latin-script name, then the one with more capitals ("MEOVV" over "Meovv": a
  // stylised name is the label's, a title-cased one a service's normalisation).
  const capitals = (n: string) => n.replace(/[^\p{Lu}]/gu, "").length;
  const rank = (n: string) => [count.get(n)!, isLatinOnly(n) ? 1 : 0, capitals(n)] as const;
  const moves: { from: string; to: string; fromListens: number; toListens: number; why: string }[] =
    [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const [to] = [...group].sort((a, b) => {
      const [x, y] = [rank(a), rank(b)];
      return y[0] - x[0] || y[1] - x[1] || y[2] - x[2] || a.localeCompare(b);
    });
    for (const from of group)
      if (from !== to!)
        moves.push({
          from,
          to: to!,
          fromListens: count.get(from)!,
          toListens: count.get(to!)!,
          why: [...(reasons.get(from) ?? [])].join(", "),
        });
  }
  // A joint credit naming a merged artist is respelled: "Fufu & Tale$" → "FUFU & Tale$".
  const renamed = new Map(moves.map((m) => [m.from, m.to]));
  for (const [credit, parts] of joint) {
    if (renamed.has(credit)) continue;
    let to = credit;
    for (const p of parts) if (renamed.has(p)) to = to.replace(p, renamed.get(p)!);
    if (to !== credit)
      moves.push({
        from: credit,
        to,
        fromListens: count.get(credit)!,
        toListens: count.get(to) ?? 0,
        why: "featured artist respelled",
      });
  }
  for (const m of moves)
    console.log(
      `"${m.from}" (${m.fromListens} listens) → "${m.to}" (${m.toListens} listens)   [${m.why}]`,
    );
  if (!apply)
    return console.log(
      `${moves.length} artist name(s) to merge, ${count.size} spelling keys to record. Dry run: add --apply.`,
    );

  const from = moves.map((m) => m.from);
  const list = JSON.stringify(from);
  const backup = await db.batch(
    [
      ...["listens", "loved_tracks", "obsessions", "obsession_history"].map((t) => ({
        sql: `SELECT '${t}' AS _table, * FROM ${t} WHERE artist_name IN (SELECT value FROM json_each(?1))`,
        args: [list],
      })),
      {
        sql: "SELECT 'artist_credits' AS _table, * FROM artist_credits WHERE credit IN (SELECT value FROM json_each(?1)) OR artist IN (SELECT value FROM json_each(?1))",
        args: [list],
      },
      {
        sql: "SELECT 'artist_aliases' AS _table, * FROM artist_aliases WHERE alias IN (SELECT value FROM json_each(?1)) OR artist IN (SELECT value FROM json_each(?1))",
        args: [list],
      },
      "SELECT 'artist_spellings' AS _table, * FROM artist_spellings",
    ],
    "read",
  );
  const dir = join(homedir(), "stunning-winner-backups");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `artists-dedupe-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify({ moves, rows: backup.flatMap((b) => b.rows) }, null, 1));
  console.log(`backup: ${file}`);

  const PER_MOVE = 12;
  const out = await db.batch(
    [
      ...moves.flatMap(({ from, to }) => [
        { sql: "UPDATE listens SET artist_name = ?2 WHERE artist_name = ?1", args: [from, to] },
        // A track loved under both names stays loved once (the row already under the kept name).
        {
          sql: "UPDATE OR IGNORE loved_tracks SET artist_name = ?2 WHERE artist_name = ?1",
          args: [from, to],
        },
        { sql: "DELETE FROM loved_tracks WHERE artist_name = ?1", args: [from] },
        { sql: "UPDATE obsessions SET artist_name = ?2 WHERE artist_name = ?1", args: [from, to] },
        {
          sql: "UPDATE obsession_history SET artist_name = ?2 WHERE artist_name = ?1",
          args: [from, to],
        },
        {
          sql: "UPDATE OR IGNORE artist_credits SET artist = ?2 WHERE artist = ?1",
          args: [from, to],
        },
        {
          sql: "UPDATE OR IGNORE artist_credits SET credit = ?2 WHERE credit = ?1",
          args: [from, to],
        },
        {
          sql: "DELETE FROM artist_credits WHERE artist = ?1 OR credit = ?1",
          args: [from],
        },
        { sql: "UPDATE artist_aliases SET artist = ?2 WHERE artist = ?1", args: [from, to] },
        {
          sql: "INSERT OR REPLACE INTO artist_aliases (alias, artist) VALUES (?1, ?2)",
          args: [from, to],
        },
        {
          sql: "INSERT OR REPLACE INTO artist_spellings (key, artist) VALUES (?1, ?2)",
          args: [artistKey(from), to],
        },
        // What the owner decided about the artist follows the name.
        {
          sql: "UPDATE OR REPLACE artist_choices SET artist = ?2 WHERE artist = ?1",
          args: [from, to],
        },
      ]),
      // Every remaining artist's key, the kept names first so they win their key.
      {
        sql: "INSERT OR REPLACE INTO artist_spellings (key, artist) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?1)",
        args: [JSON.stringify([...new Set(moves.map((m) => m.to))].map((n) => [artistKey(n), n]))],
      },
      {
        sql: "INSERT OR IGNORE INTO artist_spellings (key, artist) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?1)",
        args: [
          JSON.stringify(
            [...count.keys()].filter((n) => !from.includes(n)).map((n) => [artistKey(n), n]),
          ),
        ],
      },
      { sql: "UPDATE users SET data_version = data_version + 1", args: [] },
    ],
    "write",
  );
  moves.forEach((m, i) => {
    const r = out.slice(i * PER_MOVE, (i + 1) * PER_MOVE).map((x) => x.rowsAffected);
    console.log(
      `"${m.from}" → "${m.to}": listens ${r[0]}, loved ${r[1]} (+${r[2]} duplicates dropped), obsessions ${r[3]}, history ${r[4]}, credits ${r[5]! + r[6]!}`,
    );
  });
  console.log(`spelling keys recorded: ${out.at(-3)!.rowsAffected + out.at(-2)!.rowsAffected}`);
}

/**
 * Joint credits that name the same artists in another order ("Immullvad & Faussaire BTB" next to "Faussaire BTB &
 * Immullvad") split a track in two. Keeps, for each set of artists, the order with the most listens, moves the other
 * orders' listens, loved tracks and obsessions to it, and records every joint credit's order so new listens join it.
 * Writes every affected row to ~/stunning-winner-backups first.
 */
async function dedupeCreditOrder(apply: boolean) {
  // Full scan: an occasional maintenance read, never in the API.
  const names = await db.execute(
    "SELECT artist_name AS name, count(*) AS n FROM listens GROUP BY artist_name",
  );
  const groups = new Map<string, { name: string; n: number }[]>();
  for (const r of names.rows) {
    const key = creditKey(r.name as string);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), { name: r.name as string, n: r.n as number }]);
  }
  const kept = new Map<string, string>();
  const moves: { from: string; to: string; n: number }[] = [];
  for (const [key, list] of groups) {
    list.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    kept.set(key, list[0]!.name);
    for (const other of list.slice(1))
      moves.push({ from: other.name, to: list[0]!.name, n: other.n });
  }
  for (const m of moves) console.log(`"${m.from}" (${m.n}) → "${m.to}"`);
  console.log(`${moves.length} credits to move, ${kept.size} joint credits to record.`);
  if (!apply) {
    console.log("Dry run: rerun with --apply to merge them.");
    return;
  }

  const list = JSON.stringify(moves.map((m) => m.from));
  const backup = await db.batch(
    ["listens", "loved_tracks", "obsessions", "obsession_history", "artist_credits"].map((t) => ({
      sql: `SELECT '${t}' AS _table, * FROM ${t} WHERE ${t === "artist_credits" ? "credit" : "artist_name"} IN (SELECT value FROM json_each(?1))`,
      args: [list],
    })),
    "read",
  );
  const dir = join(homedir(), "stunning-winner-backups");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `credit-order-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify({ moves, rows: backup.flatMap((b) => b.rows) }, null, 1));
  console.log(`backup: ${file}`);

  const PER_MOVE = 6;
  const out = await db.batch(
    [
      ...moves.flatMap(({ from, to }) => [
        { sql: "UPDATE listens SET artist_name = ?2 WHERE artist_name = ?1", args: [from, to] },
        // A track loved under both orders stays loved once.
        {
          sql: "UPDATE OR IGNORE loved_tracks SET artist_name = ?2 WHERE artist_name = ?1",
          args: [from, to],
        },
        { sql: "DELETE FROM loved_tracks WHERE artist_name = ?1", args: [from] },
        { sql: "UPDATE obsessions SET artist_name = ?2 WHERE artist_name = ?1", args: [from, to] },
        {
          sql: "UPDATE obsession_history SET artist_name = ?2 WHERE artist_name = ?1",
          args: [from, to],
        },
        // The kept credit has its own rows: no listen is under this one any more.
        { sql: "DELETE FROM artist_credits WHERE credit = ?1", args: [from] },
      ]),
      {
        sql: "INSERT OR REPLACE INTO credit_orders (key, credit) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?1)",
        args: [JSON.stringify([...kept])],
      },
      { sql: "UPDATE users SET data_version = data_version + 1", args: [] },
    ],
    "write",
  );
  moves.forEach((m, i) => {
    const r = out.slice(i * PER_MOVE, (i + 1) * PER_MOVE).map((x) => x.rowsAffected);
    console.log(
      `"${m.from}" → "${m.to}": listens ${r[0]}, loved ${r[1]} (+${r[2]} duplicates dropped), obsessions ${r[3]}, history ${r[4]}`,
    );
  });
  console.log(`joint credit orders recorded: ${out.at(-2)!.rowsAffected}`);
}

/**
 * Every capitalisation of a track title ("High" / "HIGH") under one spelling: per first credited artist and per
 * `trackKey`, listens, loved tracks and obsessions take `pickTrack`'s spelling, and every title is recorded in
 * track_names so new listens join it. A title naming its guests ("T (feat. X)") joins the plain title when the
 * listens show they are one track (core's isPlainTitle). Dry run unless `apply`; applying first writes every affected row to
 * ~/stunning-winner-backups.
 */
async function dedupeTracks(apply: boolean) {
  const TABLES = ["listens", "loved_tracks", "obsessions", "obsession_history"];
  // Full scans: an occasional maintenance read, never in the API.
  const rs = await db.execute(
    `SELECT artist_name, track_name, sum(n) AS n FROM (
       SELECT artist_name, track_name, count(*) AS n FROM listens GROUP BY artist_name, track_name
       ${TABLES.slice(1)
         .map((t) => `UNION ALL SELECT artist_name, track_name, 0 FROM ${t}`)
         .join(" ")}
     ) GROUP BY artist_name, track_name`,
  );
  type Row = { artist: string; track: string; n: number };
  const groups = new Map<string, { key: [string, string]; rows: Row[] }>();
  for (const r of rs.rows) {
    const row = {
      artist: r.artist_name as string,
      track: r.track_name as string,
      n: r.n as number,
    };
    const key: [string, string] = [
      artistKey(splitArtistCredit(row.artist)[0] ?? row.artist),
      trackKey(row.track),
    ];
    const id = key.join("\u0000");
    const g = groups.get(id) ?? { key, rows: [] };
    g.rows.push(row);
    groups.set(id, g);
  }
  const moves: { artist: string; from: string; to: string; n: number }[] = [];
  const names: [string, string, string][] = [];
  let merged = 0;
  for (const { key, rows } of groups.values()) {
    const variants = new Map<string, number>();
    for (const r of rows) variants.set(r.track, (variants.get(r.track) ?? 0) + r.n);
    const to = pickTrack([...variants].map(([name, listens]) => ({ name, listens })));
    names.push([...key, to]);
    if (variants.size < 2) continue;
    merged++;
    const others = [...variants].filter(([n]) => n !== to).map(([n, c]) => `"${n}" (${c})`);
    console.log(`${rows[0]!.artist} — ${to} (${variants.get(to)})  ⟵  ${others.join(", ")}`);
    for (const r of rows)
      if (r.track !== to) moves.push({ artist: r.artist, from: r.track, to, n: r.n });
  }
  const kept = new Map(names.map(([a, k, to]) => [`${a}\u0000${k}`, to]));
  let featured = 0;
  for (const name of names) {
    const [lead, key, title] = name;
    const plain = titleGuests(title);
    const id = plain && `${lead}\u0000${trackKey(plain.title)}`;
    const group = id ? groups.get(id) : undefined;
    if (!plain || !id || !group) continue;
    const rows = groups.get(`${lead}\u0000${key}`)!.rows;
    const guests = plain.guests.map(artistKey);
    const count = { joint: 0, solo: 0, featured: rows.reduce((n, r) => n + r.n, 0) };
    for (const r of group.rows) {
      const credited = splitArtistCredit(r.artist).map(artistKey);
      count[guests.every((g) => credited.includes(g)) ? "joint" : "solo"] += r.n;
    }
    if (!isPlainTitle(count)) continue;
    const to = kept.get(id)!;
    featured++;
    console.log(
      `${rows[0]!.artist} — ${to} (${count.joint} with the guests, ${count.solo} without)  ⟵  "${title}" (${count.featured})`,
    );
    for (const r of rows) {
      const move = moves.find((m) => m.artist === r.artist && m.from === r.track);
      if (move) move.to = to;
      else moves.push({ artist: r.artist, from: r.track, to, n: r.n });
    }
    name[2] = to;
  }
  const total = moves.reduce((n, m) => n + m.n, 0);
  console.log(
    `${featured} title(s) naming their guests join the plain title.\n${merged} track(s) to merge, ${total} listens to rename; ${names.length} titles to record.`,
  );
  if (!apply) return console.log("Dry run: add --apply.");

  const backup = await db.batch(
    TABLES.map((t) => ({
      sql: `SELECT '${t}' AS _table, * FROM ${t} WHERE (artist_name, track_name) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?1))`,
      args: [JSON.stringify(moves.map((m) => [m.artist, m.from]))],
    })),
    "read",
  );
  const dir = join(homedir(), "stunning-winner-backups");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `tracks-dedupe-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify({ moves, rows: backup.flatMap((b) => b.rows) }, null, 1));
  console.log(`backup: ${file}`);

  // Titles already recorded under a name that moves follow it.
  const follow = moves.map((m) => [
    artistKey(splitArtistCredit(m.artist)[0] ?? m.artist),
    m.from,
    m.to,
  ]);
  const PER_MOVE = TABLES.length + 1;
  const out = await db.batch(
    [
      ...moves.flatMap((m) => [
        ...TABLES.map((t) => ({
          sql: `UPDATE OR IGNORE ${t} SET track_name = ?3 WHERE ${t === "listens" ? "user_id IN (SELECT id FROM users) AND " : ""}artist_name = ?1 AND track_name = ?2`,
          args: [m.artist, m.from, m.to],
        })),
        // A track loved under both spellings stays loved once.
        {
          sql: "DELETE FROM loved_tracks WHERE artist_name = ?1 AND track_name = ?2",
          args: [m.artist, m.from],
        },
      ]),
      ...follow.map((args) => ({
        sql: "UPDATE track_names SET track = ?3 WHERE artist_key = ?1 AND track = ?2",
        args,
      })),
      {
        sql: "INSERT OR REPLACE INTO track_names (artist_key, track_key, track) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?1)",
        args: [JSON.stringify(names)],
      },
      "UPDATE users SET data_version = data_version + 1",
    ],
    "write",
  );
  const moved = moves.reduce((n, _, i) => n + out[i * PER_MOVE]!.rowsAffected, 0);
  console.log(
    `listens renamed: ${moved} of ${total}, titles recorded: ${out.at(-2)!.rowsAffected}`,
  );
}

/**
 * Listens naming fewer artists than another credit of the same track, led by the same artist ("Drake" / "Drake, Future
 * & Molly Santana"), take the fullest one. Only when they are the same track: the credits share an album, or the
 * listens to complete have none; no "Title (feat. guest)" is kept apart; one credit names all the artists. The others
 * are listed, and joined with `also`. Every joint credit is recorded in track_credits for new listens. Dry run unless
 * `apply`; applying first writes every affected row to ~/stunning-winner-backups.
 */
async function dedupeGuests(apply: boolean, also: string[]) {
  const TABLES = ["listens", "loved_tracks", "obsessions", "obsession_history"];
  // Full scan: an occasional maintenance read, never in the API.
  const rs = await db.execute(
    "SELECT artist_name, track_name, release_name, count(*) AS n FROM listens GROUP BY 1, 2, 3",
  );
  type Credit = { credit: string; n: number; albums: Map<string, number> };
  type Song = { key: [string, string]; track: string; credits: Map<string, Credit> };
  const songs = new Map<string, Song>();
  const apart = new Set<string>();
  for (const r of rs.rows) {
    const [credit, track, n] = [r.artist_name as string, r.track_name as string, r.n as number];
    const lead = artistKey(splitArtistCredit(credit)[0] ?? credit);
    const key: [string, string] = [lead, trackKey(track)];
    const id = key.join("\u0000");
    const song = songs.get(id) ?? { key, track, credits: new Map<string, Credit>() };
    songs.set(id, song);
    const c = song.credits.get(credit) ?? { credit, n: 0, albums: new Map<string, number>() };
    song.credits.set(credit, c);
    c.n += n;
    if (r.release_name) {
      const album = albumKey(r.release_name as string);
      c.albums.set(album, (c.albums.get(album) ?? 0) + n);
    }
    const named = titleGuests(track);
    for (const g of named?.guests ?? [])
      apart.add([lead, trackKey(named!.title), artistKey(g)].join("\u0000"));
  }
  const wanted = new Set(also);
  const moves: { from: string; to: string; track: string; n: number }[] = [];
  const records: [string, string, string, string | null][] = [];
  const left: { n: number; line: string }[] = [];
  for (const [id, { key, track, credits }] of songs) {
    const all = [...credits.values()];
    const chosen = all.find((c) => wanted.has(`${c.credit} — ${track}`));
    if (chosen) wanted.delete(`${chosen.credit} — ${track}`);
    const [full] = chosen
      ? [chosen]
      : all.sort(
          (a, b) =>
            splitArtistCredit(b.credit).length - splitArtistCredit(a.credit).length || b.n - a.n,
        );
    if (!full || splitArtistCredit(full.credit).length < 2) continue;
    const partial = all.filter((c) => namesMore(full.credit, c.credit));
    const others = all.some(
      (c) => c !== full && !partial.includes(c) && creditKey(c.credit) !== creditKey(full.credit),
    );
    const version = splitArtistCredit(full.credit).some((a) =>
      apart.has(`${id}\u0000${artistKey(a)}`),
    );
    const elsewhere = partial.some(
      (c) => c.albums.size > 0 && ![...c.albums.keys()].some((a) => full.albums.has(a)),
    );
    const reason = others
      ? "several guests"
      : version
        ? "a (feat.) title is apart"
        : elsewhere
          ? "no common album"
          : undefined;
    if (!chosen && reason) {
      for (const c of partial)
        left.push({
          n: c.n,
          line: `${full.credit} — ${track} (${full.n})  ⟵  "${c.credit}" (${c.n}): ${reason}`,
        });
      continue;
    }
    for (const c of partial) moves.push({ from: c.credit, to: full.credit, track, n: c.n });
    const [album] = [...full.albums].sort((a, b) => b[1] - a[1])[0] ?? [""];
    records.push([...key, full.credit, partial.length ? null : album]);
  }
  if (wanted.size)
    throw new Error(`--also matches no credit and title: ${[...wanted].join(" | ")}`);
  moves.sort((a, b) => b.n - a.n);
  left.sort((a, b) => b.n - a.n);
  for (const m of moves) console.log(`${m.to} — ${m.track}  ⟵  "${m.from}" (${m.n})`);
  console.log("\nLeft as they are:");
  for (const l of left) console.log(l.line);
  const total = moves.reduce((n, m) => n + m.n, 0);
  console.log(
    `\n${moves.length} credit(s) to complete, ${total} listens; ${left.length} left out; ${records.length} credits to record.`,
  );
  if (!apply) return console.log("Dry run: add --apply.");

  const backup = await db.batch(
    TABLES.map((t) => ({
      sql: `SELECT '${t}' AS _table, * FROM ${t} WHERE (artist_name, track_name) IN (SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]') FROM json_each(?1))`,
      args: [JSON.stringify(moves.map((m) => [m.from, m.track]))],
    })),
    "read",
  );
  const dir = join(homedir(), "stunning-winner-backups");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `guests-dedupe-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify({ moves, rows: backup.flatMap((b) => b.rows) }, null, 1));
  console.log(`backup: ${file}`);

  const PER_MOVE = TABLES.length + 1;
  const out = await db.batch(
    [
      ...moves.flatMap((m) => [
        ...TABLES.map((t) => ({
          sql: `UPDATE OR IGNORE ${t} SET artist_name = ?3 WHERE ${t === "listens" ? "user_id IN (SELECT id FROM users) AND " : ""}artist_name = ?1 AND track_name = ?2`,
          args: [m.from, m.track, m.to],
        })),
        {
          sql: "DELETE FROM loved_tracks WHERE artist_name = ?1 AND track_name = ?2",
          args: [m.from, m.track],
        },
      ]),
      {
        sql: "INSERT OR REPLACE INTO track_credits (artist_key, track_key, credit, album_key) SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), json_extract(value, '$[3]') FROM json_each(?1)",
        args: [JSON.stringify(records)],
      },
      "UPDATE users SET data_version = data_version + 1",
    ],
    "write",
  );
  const moved = moves.reduce((n, _, i) => n + out[i * PER_MOVE]!.rowsAffected, 0);
  console.log(`listens completed: ${moved} of ${total}`);
}

/**
 * Listens stored without an album join the only album the user has that title on, under that credit (the rule new
 * listens follow, core `knownAlbums`). A title on several albums, or on none, is left alone. Dry run unless `apply`;
 * applying first writes the ids it changes to ~/stunning-winner-backups.
 */
async function fillAlbums(apply: boolean) {
  // Full scan: an occasional maintenance read, never in the API.
  const only = `SELECT user_id, artist_name, track_name, min(release_name) AS album FROM listens
     WHERE release_name IS NOT NULL GROUP BY 1, 2, 3 HAVING count(DISTINCT release_name) = 1`;
  const rs = await db.execute(
    `SELECT l.id, l.artist_name, l.track_name, k.album FROM listens AS l JOIN (${only}) AS k
       ON k.user_id = l.user_id AND k.artist_name = l.artist_name AND k.track_name = l.track_name
     WHERE l.release_name IS NULL`,
  );
  const albums = new Map<string, number>();
  for (const r of rs.rows) {
    const name = `${r.artist_name as string} – ${r.album as string}`;
    albums.set(name, (albums.get(name) ?? 0) + 1);
  }
  for (const [name, n] of [...albums].sort((a, b) => b[1] - a[1]).slice(0, 30))
    console.log(`${String(n).padStart(5)}  ${name}`);
  console.log(
    `listens without an album that have only one: ${rs.rows.length}, on ${albums.size} albums`,
  );
  if (!apply) return console.log("dry run: pass --apply to write");

  const dir = join(homedir(), "stunning-winner-backups");
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `albums-fill-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify(rs.rows.map((r) => [r.id, r.album])));
  console.log(`backup: ${file}`);
  const out = await db.batch(
    [
      {
        sql: `UPDATE listens SET release_name = k.album FROM (${only}) AS k
               WHERE listens.release_name IS NULL AND k.user_id = listens.user_id
                 AND k.artist_name = listens.artist_name AND k.track_name = listens.track_name`,
        args: [],
      },
      { sql: "UPDATE users SET data_version = data_version + 1", args: [] },
    ],
    "write",
  );
  console.log(`listens given their album: ${out[0]?.rowsAffected}`);
}

/** Forgets the full credits that a merge renamed: new listens would bring the old names back. */
const forgetStaleCredits = () =>
  db.execute("DELETE FROM track_credits WHERE credit NOT IN (SELECT artist_name FROM listens)");

const [command, arg] = process.argv.slice(2);
switch (command) {
  case "migrate":
    await migrate();
    break;
  case "status":
    await status();
    break;
  case "import":
    if (!arg) throw new Error("usage: import <dump.sql>");
    await importDump(arg);
    break;
  case "backfill-credits":
    await backfillCredits(process.argv.includes("--rebuild"));
    break;
  case "merge-artist": {
    const [from, to] = process.argv.slice(3);
    if (!from || !to) throw new Error("usage: merge-artist <from> <to>");
    await mergeArtist(from, to);
    await forgetStaleCredits();
    break;
  }
  case "merge-album": {
    const [artist, from, to] = process.argv.slice(3);
    if (!artist || !from || !to) throw new Error("usage: merge-album <artist> <from> <to>");
    await mergeAlbum(artist, from, to);
    break;
  }
  case "dedupe-albums":
    await dedupeAlbums(process.argv.includes("--apply"));
    break;
  case "dedupe-artists":
    await dedupeArtists(process.argv.includes("--apply"));
    if (process.argv.includes("--apply")) await forgetStaleCredits();
    break;
  case "dedupe-tracks":
    await dedupeTracks(process.argv.includes("--apply"));
    break;
  case "dedupe-guests":
    await dedupeGuests(
      process.argv.includes("--apply"),
      process.argv.flatMap((a, i, all) => (all[i - 1] === "--also" ? [a] : [])),
    );
    break;
  case "fill-albums":
    await fillAlbums(process.argv.includes("--apply"));
    break;
  case "dedupe-credit-order":
    await dedupeCreditOrder(process.argv.includes("--apply"));
    if (process.argv.includes("--apply")) await forgetStaleCredits();
    break;
  default:
    console.error(
      "usage: vpx scripts/turso.ts migrate | status | import <dump.sql> | backfill-credits",
    );
    process.exit(1);
}
db.close();
