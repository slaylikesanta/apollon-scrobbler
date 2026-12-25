/**
 * What the catalogue says of an album: its type, release date, label, length and tracks, from Deezer's public API.
 *
 * Found once by name, then kept as JSON in the artwork bucket, so a page does not depend on Deezer. A sheet is
 * looked up again after SHEET_TTL (a release announced early gets its other tracks later), a miss after MISS_TTL;
 * when Deezer does not answer, the old sheet stays and nothing is stored.
 *
 * Names must be the same, not just close as for a sleeve: "Red", "Red (Taylor's Version)" and a chapter of it are
 * three lists of tracks. No sheet is better than another album's.
 */
import {
  type ArtworkBucket,
  artistAliases,
  artistVariants,
  deezer,
  fold,
  otherScript,
} from "./covers.ts";

export type AlbumType = "album" | "ep" | "single";

export interface AlbumSheet {
  type: AlbumType | null;
  /** "1998-01-16". */
  releaseDate: string | null;
  label: string | null;
  /** The whole album, in seconds. */
  duration: number;
  /** In the album's order. */
  tracks: { title: string; duration: number }[];
}

const DAY_MS = 86_400_000;
const SHEET_TTL = 90 * DAY_MS;
const MISS_TTL = 7 * DAY_MS;

interface Candidate {
  id: number;
  title: string;
  artist: string;
  type: AlbumType | null;
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const seconds = (v: unknown) => (typeof v === "number" && v > 0 ? v : 0);
const albumType = (v: unknown): AlbumType | null =>
  v === "album" || v === "ep" || v === "single" ? v : null;

/** Same letters whatever the case, accents and punctuation; a name made of signs only ("÷") is itself. */
const key = (name: string) => fold(name) || name.trim().toLowerCase();

/** The plain name of an edition: "Red (Deluxe Edition)" → "Red". "(Taylor's Version)" is another album and stays. */
export const plainAlbum = (album: string) =>
  album
    .replace(/\s+-\s+(single|ep)$/i, "")
    .replace(
      /\s*[([][^)\]]*\b(deluxe|edition|remaster(ed)?|expanded|bonus|anniversary)\b[^)\]]*[)\]]/gi,
      "",
    )
    .trim() || album;

/**
 * The album asked for among the results: the very name first, then its plain name or another edition; for the same
 * name, the album before the EP before the single, then Deezer's order.
 */
export function pickAlbum(
  results: Candidate[],
  album: string,
  artists: string[],
): Candidate | undefined {
  const names = new Set(artists.map(key));
  const rank = (c: Candidate) =>
    (key(c.title) === key(album) ? 0 : 10) +
    (c.type === "album" ? 0 : c.type === "ep" ? 1 : c.type === "single" ? 2 : 3);
  return results
    .filter((c) => names.has(key(c.artist)) && key(plainAlbum(c.title)) === key(plainAlbum(album)))
    .sort((a, b) => rank(a) - rank(b))[0];
}

function candidate(item: unknown): Candidate[] {
  const i = item as Record<string, unknown> | null;
  const title = text(i?.title);
  const artist = text((i?.artist as { name?: unknown } | undefined)?.name);
  return i && typeof i.id === "number" && title && artist
    ? [{ id: i.id, title, artist, type: albumType(i.record_type) }]
    : [];
}

type Sleep = (ms: number) => Promise<void>;
const pause: Sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** The sheet, `null` when Deezer has no such album, `undefined` when it could not answer. */
export async function findAlbumSheet(
  artist: string,
  album: string,
  fetcher: typeof fetch = fetch,
  sleep: Sleep = pause,
): Promise<AlbumSheet | null | undefined> {
  const artists = artistVariants(artist);
  const quote = (s: string) => `"${s.replace(/"/g, "")}"`;
  let failed = false;
  /** The right title by an artist written in another script: maybe the same one. */
  const otherNames: Candidate[] = [];
  const results: Candidate[] = [];
  let found: Candidate | undefined;
  // Deezer's precise search misses albums that its loose one finds ("HNDRXX" by Future), and the other way round.
  // The names are checked either way; another edition is only taken once every search was tried.
  const queries = new Set(
    artists.flatMap((name) =>
      [album, plainAlbum(album)].flatMap((title) => [
        `artist:${quote(name)} album:${quote(title)}`,
        `${name} ${title}`,
      ]),
    ),
  );
  for (const q of queries) {
    const path = `/search/album?q=${encodeURIComponent(q)}&limit=25`;
    const body = await deezer(path, fetcher, sleep, (b) => Array.isArray(b.data));
    if (!body) {
      failed = true;
      continue;
    }
    const page = (body.data as unknown[]).flatMap(candidate);
    results.push(...page);
    otherNames.push(...page.filter((c) => otherScript(artist, c.artist)));
    found = pickAlbum(results, album, artists);
    if (found && key(found.title) === key(album)) break;
  }
  if (
    !found &&
    pickAlbum(
      otherNames,
      album,
      otherNames.map((c) => c.artist),
    )
  ) {
    const aliases = await artistAliases(artist, fetcher);
    if (!aliases) return undefined;
    found = pickAlbum(otherNames, album, aliases);
  }
  if (!found) return failed ? undefined : null;

  const { id } = found;
  const [sheet, list] = await Promise.all([
    deezer(`/album/${id}`, fetcher, sleep, (b) => b.id === id),
    deezer(`/album/${id}/tracks?limit=500`, fetcher, sleep, (b) => Array.isArray(b.data)),
  ]);
  if (!sheet || !list) return undefined;
  const tracks = (list.data as Record<string, unknown>[]).flatMap((t) => {
    const title = text(t.title);
    return title ? [{ title, duration: seconds(t.duration) }] : [];
  });
  if (tracks.length === 0) return null;
  const date = text(sheet.release_date);
  return {
    type: albumType(sheet.record_type) ?? found.type,
    // An unknown date is "0000-00-00".
    releaseDate:
      date && /^[1-9]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date) ? date : null,
    label: text(sheet.label),
    duration: seconds(sheet.duration) || tracks.reduce((sum, t) => sum + t.duration, 0),
    tracks,
  };
}

interface Stored<T> {
  at: number;
  value: T | null;
}

interface Deps {
  bucket?: ArtworkBucket | undefined;
  fetcher?: typeof fetch;
  sleep?: Sleep;
  now?: () => number;
}

async function storageKey(kind: string, names: string[]): Promise<string> {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const bytes = new TextEncoder().encode(names.map(norm).join("\u0000"));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  // Change the version when a lookup gets smarter, or what is stored gets another shape.
  return `sheets/v3/${kind}/${[...digest].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** What is stored, or what `find` gives (then stored, a miss too). Pages show without it: any failure is null. */
async function remembered<T>(
  kind: string,
  names: string[],
  ttl: number,
  deps: Deps,
  find: () => Promise<T | null | undefined>,
): Promise<T | null> {
  let old: Stored<T> | undefined;
  try {
    const now = (deps.now ?? Date.now)();
    const at = await storageKey(kind, names);
    const object = await deps.bucket?.get(at);
    if (object) old = JSON.parse(new TextDecoder().decode(await object.arrayBuffer())) as Stored<T>;
    if (old && now - old.at < (old.value ? ttl : MISS_TTL)) return old.value;
    const value = await find();
    if (value === undefined) return old?.value ?? null;
    await deps.bucket?.put(at, JSON.stringify({ at: now, value } satisfies Stored<T>), {
      httpMetadata: { contentType: "application/json" },
    });
    return value;
  } catch {
    return old?.value ?? null;
  }
}

export const albumSheet = (artist: string, album: string, deps: Deps = {}) =>
  remembered<AlbumSheet>("album", [artist, album], SHEET_TTL, deps, () =>
    findAlbumSheet(artist, album, deps.fetcher, deps.sleep),
  );

/** The type of each release of an artist, by the key of its name (`releaseType` reads it). */
export type ReleaseTypes = Record<string, AlbumType>;

/** New releases come out: a discography is read again sooner than an album's sheet. */
const DISCOGRAPHY_TTL = 7 * DAY_MS;
/** Artists of the very same name whose discographies are read, most followed first. */
const HOMONYMS = 3;

/**
 * Every release of an artist with its type, in one request per artist of that very name. For homonyms, the most
 * followed one's releases win; the others only add names it does not have.
 */
export async function findReleaseTypes(
  artist: string,
  fetcher: typeof fetch = fetch,
  sleep: Sleep = pause,
): Promise<ReleaseTypes | null | undefined> {
  const path = `/search/artist?q=${encodeURIComponent(artist)}&limit=25`;
  const body = await deezer(path, fetcher, sleep, (b) => Array.isArray(b.data));
  if (!body) return undefined;
  const found = (body.data as Record<string, unknown>[]).flatMap((a) => {
    const name = text(a.name);
    return name && typeof a.id === "number"
      ? [{ id: a.id, name, fans: typeof a.nb_fan === "number" ? a.nb_fan : 0 }]
      : [];
  });
  const named = (names: string[]) => {
    const keys = new Set(names.map(key));
    return found.filter((a) => keys.has(key(a.name)));
  };
  let same = named(artistVariants(artist));
  if (same.length === 0 && found.some((a) => otherScript(artist, a.name))) {
    const aliases = await artistAliases(artist, fetcher);
    if (!aliases) return undefined;
    same = named(aliases);
  }
  if (same.length === 0) return null;

  const lists = await Promise.all(
    same
      .sort((a, b) => b.fans - a.fans)
      .slice(0, HOMONYMS)
      .map((a) =>
        deezer(`/artist/${a.id}/albums?limit=500`, fetcher, sleep, (b) => Array.isArray(b.data)),
      ),
  );
  const types: ReleaseTypes = {};
  for (const list of lists) {
    if (!list) return undefined;
    const mine: ReleaseTypes = {};
    for (const release of list.data as Record<string, unknown>[]) {
      const title = text(release.title);
      if (!title) continue;
      // Anything else Deezer names ("compile") is a full-length release.
      const type = albumType(release.record_type) ?? "album";
      const name = key(title);
      // A single often has its album's name: the album wins.
      if (!Object.hasOwn(mine, name) || order(type) < order(mine[name]!)) mine[name] = type;
    }
    for (const [name, type] of Object.entries(mine))
      if (!Object.hasOwn(types, name)) types[name] = type;
  }
  return types;
}

const order = (type: AlbumType) => ["album", "ep", "single"].indexOf(type);

/** The type of a release: its very name's, else its plain name's; undefined when the catalogue has neither. */
export function releaseType(types: ReleaseTypes, album: string): AlbumType | undefined {
  return [key(album), key(plainAlbum(album))]
    .filter((name) => Object.hasOwn(types, name))
    .map((name) => types[name])[0];
}

export const releaseTypes = (artist: string, deps: Deps = {}) =>
  remembered<ReleaseTypes>("artist", [artist], DISCOGRAPHY_TTL, deps, () =>
    findReleaseTypes(artist, deps.fetcher, deps.sleep),
  );
