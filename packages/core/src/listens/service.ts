import type { ApiListen, TrackMetadata, User } from "@scrobbler/types";
import { ApiError } from "../errors/index.ts";
import type {
  ArtistChoiceRepository,
  ArtistRepository,
  Clock,
  ListenRepository,
  PlayingNowRepository,
  NewTrackCredit,
  TrackCredit,
  TrackRename,
} from "../ports/index.ts";
import {
  albumNamedAfter,
  artistKey,
  bilingualParts,
  canonicalArtist,
  hasNativeScript,
  isLatinOnly,
  isNativeOnly,
  untangleTitle,
  withoutServiceLabel,
} from "../artists/names.ts";
import { albumKey, isEdition, withoutStoreSuffixes } from "../albums/names.ts";
import { outranksTrack, titleGuests, trackKey } from "../tracks/names.ts";
import { creditKey, namesMore, splitArtistCredit } from "../artists/credits.ts";
import { LISTEN_LIMITS } from "./limits.ts";
import { toApiListen, toNewListen } from "./mapping.ts";
import { validateSubmission } from "./validate.ts";

export interface ListenListParams {
  min_ts?: string | undefined;
  max_ts?: string | undefined;
  count?: string | undefined;
}

export interface ListenListResult {
  count: number;
  listens: ApiListen[];
  latest_listen_ts: number | null;
  oldest_listen_ts: number | null;
}

export interface SubmitResult {
  accepted: number;
  inserted: number;
}

function parseIntParam(name: string, raw: string | undefined): number | undefined {
  if (raw === undefined || raw === "") return undefined;
  if (!/^\d+$/.test(raw))
    throw ApiError.badRequest(`Invalid ${name}: must be a non-negative integer.`);
  return Number(raw);
}

function playingNowTtl(meta: TrackMetadata): number {
  const info = meta.additional_info ?? {};
  const seconds =
    typeof info.duration_ms === "number"
      ? Math.ceil(info.duration_ms / 1000)
      : typeof info.duration === "number"
        ? info.duration
        : undefined;
  if (seconds === undefined) return LISTEN_LIMITS.playingNowDefaultTtl;
  return Math.min(seconds, LISTEN_LIMITS.playingNowMaxTtl);
}

export class ListenService {
  constructor(
    private readonly listens: ListenRepository,
    private readonly playingNow: PlayingNowRepository,
    private readonly clock: Clock,
    private readonly artists?: ArtistRepository,
    private readonly choices?: ArtistChoiceRepository,
  ) {}

  /**
   * One name per artist: "헤이즈 Heize" joins the "Heize" the library already has (or becomes "Heize"),
   * and the forms seen are remembered so that "헤이즈" alone joins it later too.
   */
  private async canonicalNames(user: User, names: string[]): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    // Latin-only names are stored as sent: no lookup at all, so most imports stay one round trip.
    const distinct = [...new Set(names)].filter(hasNativeScript);
    if (!this.artists || distinct.length === 0) return out;
    const candidates = new Set<string>(distinct);
    for (const n of distinct) {
      const parts = bilingualParts(n);
      if (parts) candidates.add(parts.latin).add(parts.native);
    }
    const [aliases, known] = await Promise.all([
      this.artists.aliases(distinct),
      this.artists.known(user.id, [...candidates]),
    ]);
    const learn: [string, string][] = [];
    for (const n of distinct) {
      const result = canonicalArtist(n, known, aliases);
      if (result.artist !== n) out.set(n, result.artist);
      learn.push(...result.learn);
    }
    // "여자친구" seen for the first time while the library has GFRIEND's "여자친구 The 7th Mini Album": the label
    // titles its releases with the native name, so it is GFRIEND. Only when exactly one Latin-script artist fits.
    for (const n of distinct) {
      if (out.has(n) || known.has(n) || !isNativeOnly(n)) continue;
      const albums = await this.artists.albumsStartingWith(user.id, n);
      const named = [
        ...new Set(
          albums
            .filter((a) => albumNamedAfter(a.album, n) && isLatinOnly(a.artist))
            .map((a) => a.artist),
        ),
      ];
      if (named.length === 1) {
        out.set(n, named[0]!);
        learn.push([n, named[0]!]);
      }
    }
    if (learn.length) await this.artists.learnAliases(learn);
    return out;
  }

  /**
   * One spelling per artist, one name per album and one spelling per track title, in one round trip.
   *
   * Artists: "Despo' Rutti" joins the "Despo Rutti" already stored (case, apostrophes, periods, dashes and spaces
   * ignored, see `artistKey`); the first spelling seen is the one kept. The artists of a joint credit are respelled
   * too ("Fufu & Tale$" becomes "FUFU & Tale$" when the library has FUFU), so a featuring never starts a second artist.
   *
   * Albums: "Midnights [Clean]" is stored as "Midnights", "Love, Yerin - EP" as "Love, Yerin", and every edition and
   * capitalisation of an album under the name the library already uses for it (`albumKey`, under the credit's first
   * artist, so "Taylor Swift, Ice Spice" files "Midnights (The Til Dawn Edition)" with Taylor Swift's Midnights).
   * When a fuller edition arrives after the plain album, the album takes the edition's name (one more round trip,
   * once per album).
   *
   * Tracks: "High" joins the "HIGH" already stored for the credit's first artist (`trackKey`: case, quote style and
   * spacing ignored). The spelling with the most capitals names the track, so when "HIGH" arrives after "High" the
   * earlier listens take it (one more round trip, once per spelling).
   */
  private async sameNames(
    user: User,
    listens: { trackMetadata: TrackMetadata }[],
    learn: boolean,
  ): Promise<void> {
    const named = listens.filter((l) => l.trackMetadata.release_name);
    for (const l of named) {
      const album = withoutStoreSuffixes(l.trackMetadata.release_name!);
      if (album !== l.trackMetadata.release_name)
        l.trackMetadata = { ...l.trackMetadata, release_name: album };
    }
    if (!this.artists || listens.length === 0) return;

    const names = [...new Set(listens.map((l) => l.trackMetadata.artist_name))];
    const parts = new Map(names.map((n) => [n, splitArtistCredit(n)]));
    const byKey = new Map<string, string>();
    for (const n of names) if (!byKey.has(artistKey(n))) byKey.set(artistKey(n), n);
    for (const list of parts.values())
      if (list.length > 1)
        for (const p of list) if (!byKey.has(artistKey(p))) byKey.set(artistKey(p), p);

    const albumOf = (m: TrackMetadata) => {
      const artist = parts.get(m.artist_name)?.[0] ?? m.artist_name;
      const key: [string, string] = [artistKey(artist), albumKey(m.release_name!)];
      return { artist, key, id: `${key[0]}\u0000${key[1]}` };
    };
    const entries = new Map<string, [string, string, string]>();
    for (const { trackMetadata: m } of named) {
      const a = albumOf(m);
      if (!entries.has(a.id)) entries.set(a.id, [a.key[0], a.key[1], m.release_name!]);
    }

    const trackOf = (m: TrackMetadata) => {
      const artist = parts.get(m.artist_name)?.[0] ?? m.artist_name;
      const key: [string, string] = [artistKey(artist), trackKey(m.track_name)];
      return { artist, key, id: `${key[0]}\u0000${key[1]}` };
    };
    // The best spelling of each title in this request.
    const titles = new Map<string, { artist: string; key: [string, string]; track: string }>();
    for (const { trackMetadata: m } of listens) {
      const { id, artist, key } = trackOf(m);
      const best = titles.get(id);
      if (!best || outranksTrack(m.track_name, best.track))
        titles.set(id, { artist, key, track: m.track_name });
    }

    // A joint credit in another order than the library's ("B & A" for "A & B") joins the stored order. The key
    // comes from spelling keys, so it does not depend on how each part is spelled.
    const orders = new Map<string, string>();
    for (const n of names) {
      const key = creditKey(n);
      if (key && !orders.has(key)) orders.set(key, n);
    }

    const stored = await this.artists.names(
      [...byKey],
      [...entries.values()],
      [...orders],
      [...titles.values()].map((t) => [...t.key, t.track]),
      // A title naming its guests may be stored under the plain one.
      [...titles.values()].flatMap(({ key: [artist, key], track }) => {
        const plain = titleGuests(track)?.title;
        const keys = plain ? [key, trackKey(plain)] : [key];
        return keys.map((k): [string, string] => [artist, k]);
      }),
    );
    const spelled = (n: string) => stored.artists.get(artistKey(n)) ?? byKey.get(artistKey(n)) ?? n;
    const respelled = new Map<string, string>();
    for (const n of names) {
      const list = parts.get(n)!;
      let name = n;
      if (list.length > 1) {
        const key = creditKey(n)!;
        const kept = stored.credits.get(key) ?? orders.get(key)!;
        name = kept === n ? n : kept;
        for (const p of splitArtistCredit(name))
          if (spelled(p) !== p) name = name.replace(p, spelled(p));
      } else name = spelled(n);
      respelled.set(n, name);
    }

    const renames: TrackRename[] = [];
    for (const [id, { artist, key, track }] of titles) {
      const from = stored.tracks.get(id);
      // A title recorded under another one ("T (feat. X)" under "T", see dedupe-tracks) is not a spelling of it.
      if (from === undefined || trackKey(from) !== key[1] || !outranksTrack(track, from)) continue;
      renames.push({ key, artist: spelled(artist), from, to: track });
      stored.tracks.set(id, track);
    }
    if (renames.length) await this.artists.renameTracks(user.id, renames);

    const upgraded = new Set<string>();
    for (const l of listens) {
      const m = l.trackMetadata;
      let next = {
        ...m,
        artist_name: respelled.get(m.artist_name) ?? m.artist_name,
        track_name: stored.tracks.get(trackOf(m).id) ?? m.track_name,
      };
      if (m.release_name) {
        const a = albumOf(m);
        let album = stored.albums.get(a.id) ?? m.release_name;
        // An edition replaces the plain album. Another edition replaces the stored one only when it brings a
        // track the stored one does not have (it is the fuller, usually newer, edition: "The Til Dawn Edition"
        // after "3am Edition"); once moved, every track is under it, so two editions never take turns.
        const upgrade =
          isEdition(m.release_name) &&
          m.release_name !== album &&
          !upgraded.has(a.id) &&
          (!isEdition(album) ||
            !(await this.artists.albumHasTrack(
              user.id,
              spelled(a.artist),
              album,
              next.track_name,
            )));
        if (upgrade) {
          await this.artists.renameAlbum(user.id, a.key, spelled(a.artist), album, m.release_name);
          stored.albums.set(a.id, m.release_name);
          upgraded.add(a.id);
          album = m.release_name;
        }
        next = { ...next, release_name: album };
      }
      if (
        next.artist_name !== m.artist_name ||
        next.track_name !== m.track_name ||
        next.release_name !== m.release_name
      )
        l.trackMetadata = next;
    }
    await this.fullCredits(user, listens, stored.songs, learn);
    if (learn) await this.knownAlbums(user, listens);
  }

  /**
   * Some players send a track without its album (a replay, a video). When the library has that title, under that
   * credit, on exactly one album, the listen joins it, so the album counts every play of its tracks. A title heard
   * on several albums (a single and its album) stays as sent. One round trip, only when a listen has no album.
   */
  private async knownAlbums(
    user: User,
    listens: { trackMetadata: TrackMetadata }[],
  ): Promise<void> {
    const bare = listens.filter((l) => !l.trackMetadata.release_name);
    if (bare.length === 0) return;
    const id = (m: TrackMetadata) => `${m.artist_name}\u0000${m.track_name}`;
    const asked = new Map(
      bare.map((l): [string, [string, string]] => [
        id(l.trackMetadata),
        [l.trackMetadata.artist_name, l.trackMetadata.track_name],
      ]),
    );
    const albums = await this.artists!.albumsOf(user.id, [...asked.values()]);
    for (const l of bare) {
      const album = albums.get(id(l.trackMetadata));
      if (album) l.trackMetadata = { ...l.trackMetadata, release_name: album };
    }
  }

  /**
   * Many services only name a track's lead artist. A listen crediting fewer artists than its track's fullest known
   * credit takes that credit, so it counts for the guests too; a fuller credit than the known one is learned first.
   */
  private async fullCredits(
    user: User,
    listens: { trackMetadata: TrackMetadata }[],
    known: Map<string, TrackCredit>,
    learn: boolean,
  ): Promise<void> {
    const songOf = (m: TrackMetadata): [string, string] => [
      artistKey(splitArtistCredit(m.artist_name)[0] ?? m.artist_name),
      trackKey(m.track_name),
    ];
    if (learn) {
      const fuller = new Map<string, NewTrackCredit>();
      for (const { trackMetadata: m } of listens) {
        const key = songOf(m);
        const id = key.join("\u0000");
        const best = fuller.get(id)?.credit ?? known.get(id)?.credit;
        if (best ? !namesMore(m.artist_name, best) : splitArtistCredit(m.artist_name).length < 2)
          continue;
        const album = m.release_name ?? null;
        fuller.set(id, {
          key,
          track: m.track_name,
          credit: m.artist_name,
          album,
          albumKey: album ? albumKey(album) : "",
        });
      }
      if (fuller.size)
        for (const [id, c] of await this.artists!.learnCredits(user.id, [...fuller.values()]))
          known.set(id, c);
    }
    for (const l of listens) {
      const m = l.trackMetadata;
      const full = known.get(songOf(m).join("\u0000"));
      if (!full || !namesMore(full.credit, m.artist_name)) continue;
      if (full.albumKey === null || !m.release_name || albumKey(m.release_name) === full.albumKey)
        l.trackMetadata = { ...m, artist_name: full.credit };
    }
  }

  async submit(user: User, body: unknown): Promise<SubmitResult> {
    const submission = validateSubmission(body);
    const now = this.clock();
    // "Song • STAYC" -> "STAYC": a service's type label is never part of the artist's name.
    // "GFRIEND : 유리구슬 (Glass Bead)" by artist field, with that title -> "GFRIEND".
    for (const l of submission.listens) {
      const m = l.trackMetadata;
      const { artist, track } = untangleTitle(withoutServiceLabel(m.artist_name), m.track_name);
      if (artist !== m.artist_name || track !== m.track_name)
        l.trackMetadata = { ...m, artist_name: artist, track_name: track };
    }
    const rename = (renamed: Map<string, string>) => {
      for (const l of submission.listens) {
        const artist = renamed.get(l.trackMetadata.artist_name);
        if (artist) l.trackMetadata = { ...l.trackMetadata, artist_name: artist };
      }
    };
    rename(
      await this.canonicalNames(
        user,
        submission.listens.map((l) => l.trackMetadata.artist_name),
      ),
    );
    await this.sameNames(user, submission.listens, submission.listenType !== "playing_now");

    if (submission.listenType === "playing_now") {
      const [listen] = submission.listens;
      if (listen) {
        await this.playingNow.set({
          userId: user.id,
          trackMetadata: listen.trackMetadata,
          expiresAt: now + playingNowTtl(listen.trackMetadata),
        });
      }
      return { accepted: 1, inserted: 0 };
    }

    const rows = await Promise.all(
      submission.listens.map((l) => toNewListen(l.listenedAt ?? now, l.trackMetadata)),
    );
    const inserted = await this.listens.insertMany(user.id, rows, now);
    return { accepted: rows.length, inserted };
  }

  /** `includeHidden`: also the listens of hidden artists. Only for the user's own export. */
  async list(
    user: User,
    params: ListenListParams,
    includeHidden = false,
  ): Promise<ListenListResult> {
    const minTs = parseIntParam("min_ts", params.min_ts);
    const maxTs = parseIntParam("max_ts", params.max_ts);
    const count = parseIntParam("count", params.count) ?? LISTEN_LIMITS.defaultItemsPerGet;
    if (minTs !== undefined && maxTs !== undefined && minTs >= maxTs) {
      throw ApiError.badRequest("min_ts should be less than max_ts.");
    }
    const limit = Math.min(Math.max(count, 0), LISTEN_LIMITS.maxItemsPerGet);
    const page = await this.listens.page({
      userId: user.id,
      minTs,
      maxTs,
      limit,
      includeHidden,
    });
    const listens = page.listens.map((l) => toApiListen(l, user.name));
    return {
      count: listens.length,
      listens,
      latest_listen_ts: page.latestListenTs,
      oldest_listen_ts: page.oldestListenTs,
    };
  }

  async current(user: User): Promise<TrackMetadata | null> {
    const entry = await this.playingNow.get(user.id, this.clock());
    if (!entry) return null;
    // What plays may be credited in a way no listen has yet, so the credit is split here rather than looked up.
    if (this.choices && user.hiddenVersion > 0) {
      const choices = await this.choices.all(user.id);
      const hidden = new Set(
        [...choices].flatMap(([a, c]) => (c === "hidden" ? [artistKey(a)] : [])),
      );
      const credit = entry.trackMetadata.artist_name;
      if ([credit, ...splitArtistCredit(credit)].some((a) => hidden.has(artistKey(a)))) return null;
    }
    return entry.trackMetadata;
  }

  async delete(user: User, body: unknown): Promise<void> {
    if (typeof body !== "object" || body === null)
      throw ApiError.badRequest("Invalid JSON document submitted.");
    const { listened_at, recording_msid } = body as Record<string, unknown>;
    if (typeof listened_at !== "number" || !Number.isInteger(listened_at)) {
      throw ApiError.badRequest("JSON document must contain the key listened_at as an integer.");
    }
    if (typeof recording_msid !== "string" || recording_msid.length === 0) {
      throw ApiError.badRequest("JSON document must contain the key recording_msid.");
    }
    await this.listens.delete(user.id, listened_at, recording_msid);
  }
}
