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

interface Stored {
  at: number;
  sheet: AlbumSheet | null;
}

async function storageKey(artist: string, album: string): Promise<string> {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const bytes = new TextEncoder().encode(`${norm(artist)}\u0000${norm(album)}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  // Change the version when the lookup gets smarter, or the sheet gets another shape.
  return `sheets/v2/album/${[...digest].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** The stored sheet, or the one Deezer gives. The page shows without it: any failure is null. */
export async function albumSheet(
  artist: string,
  album: string,
  deps: {
    bucket?: ArtworkBucket | undefined;
    fetcher?: typeof fetch;
    sleep?: Sleep;
    now?: () => number;
  } = {},
): Promise<AlbumSheet | null> {
  let old: Stored | undefined;
  try {
    const now = (deps.now ?? Date.now)();
    const at = await storageKey(artist, album);
    const object = await deps.bucket?.get(at);
    if (object) old = JSON.parse(new TextDecoder().decode(await object.arrayBuffer())) as Stored;
    if (old && now - old.at < (old.sheet ? SHEET_TTL : MISS_TTL)) return old.sheet;
    const sheet = await findAlbumSheet(artist, album, deps.fetcher, deps.sleep);
    if (sheet === undefined) return old?.sheet ?? null;
    await deps.bucket?.put(at, JSON.stringify({ at: now, sheet } satisfies Stored), {
      httpMetadata: { contentType: "application/json" },
    });
    return sheet;
  } catch {
    return old?.sheet ?? null;
  }
}
