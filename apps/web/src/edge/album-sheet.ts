/**
 * What the catalogue says of an album: its type, release date, label, length and tracks, from Deezer's public API.
 *
 * Names must be the same, not just close as for a sleeve: "Red", "Red (Taylor's Version)" and a chapter of it are
 * three lists of tracks. No sheet is better than another album's.
 */
import { artistAliases, artistVariants, deezer, fold, otherScript } from "./covers.ts";
import { musicbrainz, wikidataId } from "./musicbrainz.ts";
import { pause, type Sleep } from "./remembered.ts";
import { findStory, type Story } from "./wikipedia.ts";

export type AlbumType = "album" | "ep" | "single";

export interface AlbumSheet {
  type: AlbumType | null;
  /** "1998-01-16". */
  releaseDate: string | null;
  label: string | null;
  genres: string[];
  /** The release's bar code, by which other catalogues know it. */
  upc: string | null;
  /** The whole album, in seconds. */
  duration: number;
  /** In the album's order. */
  tracks: { title: string; duration: number }[];
}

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

/** The keys an album goes by: its name, and its plain name. */
export const albumKeys = (album: string) =>
  album ? [...new Set([key(album), key(plainAlbum(album))])] : [];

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
    genres: ((sheet.genres as { data?: { name?: unknown }[] } | undefined)?.data ?? []).flatMap(
      (g) => text(g.name) ?? [],
    ),
    upc: text(sheet.upc),
    duration: seconds(sheet.duration) || tracks.reduce((sum, t) => sum + t.duration, 0),
    tracks,
  };
}

/** The opening of the album's Wikipedia article, reached by its bar code and MusicBrainz's links. */
export async function findAlbumStory(
  upc: string,
  fetcher: typeof fetch = fetch,
  sleep: Sleep = pause,
): Promise<Story | null | undefined> {
  if (!/^\d{8,14}$/.test(upc)) return null;
  // Catalogues write the same code with or without its leading zeros.
  const codes = new Set([upc, upc.replace(/^0+/, ""), upc.padStart(13, "0")]);
  const query = encodeURIComponent([...codes].map((c) => `barcode:${c}`).join(" OR "));
  const found = await musicbrainz(`/release?fmt=json&limit=5&query=${query}`, fetcher, sleep);
  if (!found) return found;
  const releases = (found.releases ?? []) as { "release-group"?: { id?: string } }[];
  const groups = new Set(releases.flatMap((r) => r["release-group"]?.id ?? []));
  if (groups.size !== 1) return null;
  const group = await musicbrainz(
    `/release-group/${[...groups][0]}?fmt=json&inc=url-rels`,
    fetcher,
    sleep,
  );
  if (!group) return group;
  const item = wikidataId(group);
  return item ? findStory(item, fetcher) : null;
}

/** The type of each release of an artist, by the key of its name (`releaseType` reads it). */
export type ReleaseTypes = Record<string, AlbumType>;

/** Artists of the very same name whose discographies are read, most followed first. */
const HOMONYMS = 3;

/** The artists of that very name on Deezer (or one of its other scripts), most followed first. */
export async function artistsNamed(
  artist: string,
  fetcher: typeof fetch,
  sleep: Sleep,
): Promise<{ id: number; name: string; fans: number }[] | null | undefined> {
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
  return same.length > 0 ? same.sort((a, b) => b.fans - a.fans) : null;
}

/**
 * Every release of an artist with its type, in one request per artist of that very name. For homonyms, the most
 * followed one's releases win; the others only add names it does not have.
 */
export async function findReleaseTypes(
  artist: string,
  fetcher: typeof fetch = fetch,
  sleep: Sleep = pause,
): Promise<ReleaseTypes | null | undefined> {
  const same = await artistsNamed(artist, fetcher, sleep);
  if (!same) return same;

  const lists = await Promise.all(
    same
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
  return albumKeys(album)
    .filter((name) => Object.hasOwn(types, name))
    .map((name) => types[name])[0];
}
