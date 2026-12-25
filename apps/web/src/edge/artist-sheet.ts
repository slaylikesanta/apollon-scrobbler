/**
 * Who an artist is: person or group, country, dates, genres, members, and the opening of their Wikipedia article.
 *
 * Homonyms are told apart by links, not by names: the artist of that name on Deezer whose discography has the
 * library's albums, then the Wikidata item with that Deezer id (wikidata.ts), else the MusicBrainz artist linked to
 * that Deezer page. Where a link is missing there is no sheet, rather than somebody else's life.
 */
import { artistsNamed, albumKeys } from "./album-sheet.ts";
import { deezer } from "./covers.ts";
import { musicbrainz, relationsOf, wikidataId } from "./musicbrainz.ts";
import { pause, type Sleep } from "./remembered.ts";
import { findOnWikidata } from "./wikidata.ts";
import { findStory, type Story } from "./wikipedia.ts";

/** A name in each language of the app. */
export type Localized = Record<"fr" | "en", string>;
export interface Member {
  name: string;
  present: boolean;
}

export interface ArtistSheet {
  deezerId: number;
  kind: "person" | "group" | null;
  country: Localized | null;
  /** Where the person was born or the group formed: "Marseille". */
  from: Localized | null;
  /** "1990-01-14", "1990-01" or "1990". */
  begin: string | null;
  end: string | null;
  genres: Localized[];
  /** A group's members, the present ones first; the groups a person belongs to. */
  members: Member[];
  story: Story | null;
}

const HOMONYMS = 5;
const MAX_GENRES = 3;
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const nameOf = (v: unknown) => text((v as { name?: unknown } | null | undefined)?.name);
const partialDate = (v: unknown) => {
  const date = text(v);
  return date && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(date) ? date : null;
};

/** The Deezer page of the library's artist: `null` when none of that name, or none among homonyms, fits. */
export async function findDeezerArtist(
  artist: string,
  albums: string[],
  fetcher: typeof fetch,
  sleep: Sleep,
): Promise<number | null | undefined> {
  const same = await artistsNamed(artist, fetcher, sleep);
  if (!same) return same;
  const wanted = new Set(albums.flatMap(albumKeys));
  // No album of theirs to compare (only heard as a guest): fine for the only artist of that name.
  if (wanted.size === 0) return same.length === 1 ? same[0]!.id : null;
  let best: { id: number; found: number } | null = null;
  for (const a of same.slice(0, HOMONYMS)) {
    const list = await deezer(`/artist/${a.id}/albums?limit=500`, fetcher, sleep, (b) =>
      Array.isArray(b.data),
    );
    if (!list) return undefined;
    const titles = new Set(
      (list.data as { title?: unknown }[]).flatMap((r) => albumKeys(text(r.title) ?? "")),
    );
    const found = [...wanted].filter((k) => titles.has(k)).length;
    if (found > (best?.found ?? 0)) best = { id: a.id, found };
  }
  return best?.id ?? null;
}

/** Wikidata first, then MusicBrainz when it does not have the artist. A miss is only one when both answered. */
export async function findArtistSheet(
  artist: string,
  albums: string[],
  fetcher: typeof fetch = fetch,
  sleep: Sleep = pause,
): Promise<ArtistSheet | null | undefined> {
  const id = await findDeezerArtist(artist, albums, fetcher, sleep);
  if (!id) return id === undefined ? undefined : null;
  const first = await findOnWikidata(id, fetcher, sleep);
  if (first) return first;
  const second = await findOnMusicBrainz(id, fetcher, sleep);
  return second ?? (first === undefined ? undefined : second);
}

const same = (name: string): Localized => ({ fr: name, en: name });
const countryName = (code: string): Localized | null => {
  // "XW" (worldwide) and the like are no countries.
  if (!/^[A-W][A-Z]$|^[YZ][A-Z]$/.test(code)) return null;
  const name = (lang: string) => new Intl.DisplayNames(lang, { type: "region" }).of(code) ?? code;
  return { fr: name("fr"), en: name("en") };
};

/** The MusicBrainz artist linked to a Deezer page. */
async function linkedArtist(deezerId: number, fetcher: typeof fetch, sleep: Sleep) {
  const page = encodeURIComponent(`https://www.deezer.com/artist/${deezerId}`);
  const link = await musicbrainz(`/url?fmt=json&inc=artist-rels&resource=${page}`, fetcher, sleep);
  if (!link) return link;
  const linked = new Set(relationsOf(link).flatMap((r) => r.artist?.id ?? []));
  // A page shared by several artists names none of them.
  if (linked.size !== 1) return null;
  const path = `/artist/${[...linked][0]}?fmt=json&inc=artist-rels+url-rels+genres`;
  return musicbrainz(path, fetcher, sleep);
}

const isGroup = (a: Record<string, unknown>) =>
  a.type === "Group" || a.type === "Orchestra" || a.type === "Choir";

function membersOf(a: Record<string, unknown>): Member[] {
  const members = new Map<string, boolean>();
  for (const r of relationsOf(a)) {
    const name = text(r.artist?.name);
    // From a group the link goes backward to its members; from a person, forward to their groups.
    if (r.type !== "member of band" || !name || (r.direction === "backward") !== isGroup(a))
      continue;
    members.set(name, (members.get(name) ?? false) || !r.ended);
  }
  return [...members]
    .map(([name, present]) => ({ name, present }))
    .sort((x, y) => Number(y.present) - Number(x.present));
}

/** A group's members, which Wikidata seldom lists. */
export async function findMembers(
  deezerId: number,
  fetcher: typeof fetch = fetch,
  sleep: Sleep = pause,
): Promise<Member[] | null | undefined> {
  const a = await linkedArtist(deezerId, fetcher, sleep);
  if (!a) return a;
  const members = isGroup(a) ? membersOf(a) : [];
  return members.length > 0 ? members : null;
}

async function findOnMusicBrainz(
  deezerId: number,
  fetcher: typeof fetch,
  sleep: Sleep,
): Promise<ArtistSheet | null | undefined> {
  const a = await linkedArtist(deezerId, fetcher, sleep);
  if (!a) return a;
  const item = wikidataId(a);
  const story = item ? await findStory(item, fetcher) : null;
  if (story === undefined) return undefined;
  const life = (a["life-span"] ?? {}) as Record<string, unknown>;
  const genres = (Array.isArray(a.genres) ? a.genres : []) as { name?: string; count?: number }[];
  const from = nameOf(a["begin-area"]);
  return {
    deezerId,
    kind: isGroup(a) ? "group" : a.type === "Person" ? "person" : null,
    country: countryName(text(a.country) ?? ""),
    from: from ? same(from) : null,
    begin: partialDate(life.begin),
    end: partialDate(life.end),
    genres: genres
      .sort((x, y) => (y.count ?? 0) - (x.count ?? 0))
      .flatMap((g) => text(g.name) ?? [])
      .slice(0, MAX_GENRES)
      .map(same),
    members: membersOf(a),
    story,
  };
}
