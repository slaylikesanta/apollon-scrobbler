/** Everything the pages ask outside catalogues, each answer remembered (see remembered.ts). Nothing here throws. */
import {
  type AlbumSheet,
  findAlbumSheet,
  findAlbumStory,
  findReleaseTypes,
  type ReleaseTypes,
} from "./album-sheet.ts";
import { type ArtistSheet, findArtistSheet, findMembers, type Member } from "./artist-sheet.ts";
import { findGeniusCredits } from "./genius.ts";
import { DAY_MS, type Deps, remembered } from "./remembered.ts";
import {
  findTrackCredits,
  findTrackSheet,
  type TrackCredits,
  type TrackSheet,
} from "./track-sheet.ts";
import type { Story } from "./wikipedia.ts";

const SHEET_TTL = 90 * DAY_MS;
/** New releases come out: a discography is read again sooner than a sheet. */
const DISCOGRAPHY_TTL = 7 * DAY_MS;

/**
 * `library` says what the library knows of the thing, and is only asked when nothing is stored; null when the
 * library does not have it, which is then not looked up at all.
 */
type Library<T> = () => Promise<T | null>;

export interface Catalogue {
  albumSheet(artist: string, album: string): Promise<AlbumSheet | null>;
  albumStory(upc: string): Promise<Story | null>;
  releaseTypes(artist: string): Promise<ReleaseTypes | null>;
  artistSheet(artist: string, library: Library<{ albums: string[] }>): Promise<ArtistSheet | null>;
  /** A group's members, asked apart: MusicBrainz is slow, the sheet does not wait for it. */
  artistMembers(deezerId: number): Promise<Member[] | null>;
  trackSheet(
    artist: string,
    track: string,
    library: Library<{ artists: string[]; album: string | null }>,
  ): Promise<TrackSheet | null>;
  /** `isrc`: the recording's code, once its sheet is known. */
  trackCredits(
    artist: string,
    track: string,
    artists: string[],
    isrc: Promise<string | null>,
  ): Promise<TrackCredits | null>;
}

/** `keep` lets a lookup the page did not wait for finish after the response, for the next visit. */
export function createCatalogue(
  deps: Deps & { geniusToken?: string | undefined },
  keep: (work: Promise<unknown>) => void = () => {},
): Catalogue {
  const { fetcher, sleep, geniusToken } = deps;
  const ask = <T>(
    kind: string,
    names: string[],
    ttl: number,
    find: () => Promise<T | null | undefined>,
  ) => {
    const answer = remembered(kind, names, ttl, deps, find);
    keep(answer);
    return answer;
  };
  return {
    albumSheet: (artist, album) =>
      ask("album", [artist, album], SHEET_TTL, () => findAlbumSheet(artist, album, fetcher, sleep)),
    albumStory: (upc) =>
      ask("album-story", [upc], SHEET_TTL, () => findAlbumStory(upc, fetcher, sleep)),
    releaseTypes: (artist) =>
      ask("discography", [artist], DISCOGRAPHY_TTL, () => findReleaseTypes(artist, fetcher, sleep)),
    artistSheet: (artist, library) =>
      ask("artist-2", [artist], SHEET_TTL, async () => {
        const known = await library();
        return known ? findArtistSheet(artist, known.albums, fetcher, sleep) : undefined;
      }),
    artistMembers: (id) =>
      ask("members", [String(id)], SHEET_TTL, () => findMembers(id, fetcher, sleep)),
    trackSheet: (artist, track, library) =>
      ask("track", [artist, track], SHEET_TTL, async () => {
        const known = await library();
        return known
          ? findTrackSheet(known.artists, track, known.album, fetcher, sleep)
          : undefined;
      }),
    trackCredits: (artist, track, artists, isrc) =>
      // Without a token nothing is kept as missing: it would hide what Genius knows once there is one.
      ask("track-credits", [artist, track], SHEET_TTL, () =>
        findTrackCredits(
          async () =>
            geniusToken ? findGeniusCredits(artists, track, geniusToken, fetcher) : undefined,
          isrc,
          fetcher,
          sleep,
        ),
      ),
  };
}
