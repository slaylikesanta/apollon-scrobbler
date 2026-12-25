/**
 * A track's facts from Deezer (length, date, release), found by its exact name and artist, and its credits from
 * MusicBrainz, found by the ISRC that Deezer gives: the code of that very recording.
 */
import { deezer, fold } from "./covers.ts";
import { musicbrainz, type Relation, relationsOf } from "./musicbrainz.ts";
import { pause, type Sleep } from "./remembered.ts";

export interface TrackSheet {
  /** In seconds. */
  duration: number;
  /** "2022-10-21". */
  releaseDate: string | null;
  album: string | null;
  isrc: string | null;
}

export interface TrackCredits {
  writers: string[];
  producers: string[];
  mixers: string[];
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const key = (name: string) => fold(name) || name.trim().toLowerCase();

/**
 * One key per song: guests and remasters are left out ("Song (feat. X)", "Song - Remastered 2011"), other versions
 * ("(Live)", "(Taylor's Version)", "(Acoustic)") stay songs of their own.
 */
export function songKey(title: string): string {
  const plain = title
    .replace(/\s*[([]\s*(feat|ft|featuring|with)\b[^)\]]*[)\]]/gi, "")
    .replace(/\s+(feat\.?|ft\.?|featuring)\s.*$/i, "")
    .replace(/\s*[([][^)\]]*\bremaster(ed)?\b[^)\]]*[)\]]/gi, "")
    .replace(/\s+-\s+[^-]*\bremaster(ed)?\b.*$/i, "");
  return key(plain);
}

/** Releases of the same song whose dates are compared. */
const RELEASES = 5;

/** `artists`: the names of the credit, any of which Deezer may put first. */
export async function findTrackSheet(
  artists: string[],
  track: string,
  album: string | null,
  fetcher: typeof fetch = fetch,
  sleep: Sleep = pause,
): Promise<TrackSheet | null | undefined> {
  const names = new Set(artists.map(key));
  const quote = (s: string) => `"${s.replace(/"/g, "")}"`;
  const lead = artists[0] ?? "";
  let failed = false;
  // The precise search misses titles that the loose one finds, and the other way round.
  for (const q of [`artist:${quote(lead)} track:${quote(track)}`, `${lead} ${track}`]) {
    const path = `/search?q=${encodeURIComponent(q)}&limit=25`;
    const body = await deezer(path, fetcher, sleep, (b) => Array.isArray(b.data));
    if (!body) {
      failed = true;
      continue;
    }
    const results = (body.data as Record<string, unknown>[]).flatMap((r) => {
      const title = text(r.title);
      const by = text((r.artist as { name?: unknown } | undefined)?.name);
      const on = text((r.album as { title?: unknown } | undefined)?.title);
      if (typeof r.id !== "number" || !title || !by || !names.has(key(by))) return [];
      if (songKey(title) !== songKey(track)) return [];
      // The library's album first, then the title as written.
      const rank =
        (album && on && key(on) === key(album) ? 0 : 2) + (key(title) === key(track) ? 0 : 1);
      return [{ id: r.id, rank }];
    });
    const best = results.sort((a, b) => a.rank - b.rank).slice(0, RELEASES);
    if (best.length === 0) continue;
    const found = await Promise.all(
      best.map((r) => deezer(`/track/${r.id}`, fetcher, sleep, (b) => b.id === r.id)),
    );
    const t = found[0];
    if (!t || found.some((f) => !f)) return undefined;
    const dates = found.flatMap((f) => {
      const date = text(f?.release_date);
      return date && /^[1-9]\d{3}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date) ? date : [];
    });
    return {
      duration: typeof t.duration === "number" && t.duration > 0 ? t.duration : 0,
      // A later edition carries its own date: the song came out with the first.
      releaseDate: dates.sort()[0] ?? null,
      album: text((t.album as { title?: unknown } | undefined)?.title),
      isrc: text(t.isrc),
    };
  }
  return failed ? undefined : null;
}

const WRITING = new Set(["writer", "composer", "lyricist"]);

/** Who wrote, produced and mixed the recording; null when MusicBrainz does not say. */
export async function findTrackCredits(
  isrc: string,
  fetcher: typeof fetch = fetch,
  sleep: Sleep = pause,
): Promise<TrackCredits | null | undefined> {
  const found = await musicbrainz(`/isrc/${encodeURIComponent(isrc)}?fmt=json`, fetcher, sleep);
  if (!found) return found;
  const id = (found.recordings as { id?: string }[] | undefined)?.[0]?.id;
  if (!id) return null;
  const recording = await musicbrainz(
    `/recording/${id}?fmt=json&inc=artist-rels+work-rels+work-level-rels`,
    fetcher,
    sleep,
  );
  if (!recording) return recording;
  const relations = relationsOf(recording);
  const people = (from: Relation[], is: (type: string) => boolean) => [
    ...new Set(from.flatMap((r) => (r.type && is(r.type) && text(r.artist?.name)) || [])),
  ];
  const credits = {
    writers: people(
      relations.flatMap((r) => r.work?.relations ?? []),
      (t) => WRITING.has(t),
    ),
    producers: people(relations, (t) => t === "producer"),
    mixers: people(relations, (t) => t === "mix"),
  };
  return Object.values(credits).some((names) => names.length > 0) ? credits : null;
}
