/**
 * A track's credits from Genius: who wrote, produced and mixed it, and what it samples. Far more complete than
 * MusicBrainz on rap. Needs a client access token (GENIUS_TOKEN). The page always links to the song on Genius.
 */
import { splitArtistCredit } from "@scrobbler/core";
import { nameKey, songKey, type TrackCredits } from "./track-sheet.ts";

const GENIUS = "https://api.genius.com";
const TIMEOUT_MS = 10_000;

interface Named {
  name?: string;
}
interface Song {
  id?: number;
  title?: string;
  url?: string;
  primary_artist?: Named;
  primary_artists?: Named[];
  writer_artists?: Named[];
  producer_artists?: Named[];
  custom_performances?: { label?: string; artists?: Named[] }[];
  song_relationships?: { relationship_type?: string; songs?: Song[] }[];
}

const names = (list: Named[] | undefined) => [
  ...new Set((list ?? []).flatMap((a) => a.name?.trim() || [])),
];

/** The very title by one of the credit's artists: Genius also has translations, demos and covers under close names. */
export function pickSong(hits: Song[], artists: string[], track: string): Song | undefined {
  const wanted = new Set(artists.map(nameKey));
  return hits.find((s) => {
    if (!s.title || songKey(s.title) !== songKey(track)) return false;
    // A duo is one artist there: "¥$, Kanye West & Ty Dolla $ign".
    const by = names([s.primary_artist ?? {}, ...(s.primary_artists ?? [])]);
    return by.flatMap((n) => [n, ...splitArtistCredit(n)]).some((n) => wanted.has(nameKey(n)));
  });
}

/** The credits, `null` when Genius has no such song or no credit for it, `undefined` when it could not answer. */
export async function findGeniusCredits(
  artists: string[],
  track: string,
  token: string,
  fetcher: typeof fetch = fetch,
): Promise<TrackCredits | null | undefined> {
  const get = async (path: string) => {
    const res = await fetcher(GENIUS + path, {
      headers: { authorization: `Bearer ${token}`, accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Genius: ${res.status}`);
    return ((await res.json()) as { response?: { hits?: { result?: Song }[]; song?: Song } })
      .response;
  };
  try {
    const query = encodeURIComponent(`${artists[0] ?? ""} ${track}`);
    const found = await get(`/search?per_page=20&q=${query}`);
    if (!Array.isArray(found?.hits)) return undefined;
    const hit = pickSong(
      found.hits.flatMap((h) => h.result ?? []),
      artists,
      track,
    );
    if (!hit?.id) return null;
    const song = (await get(`/songs/${hit.id}?text_format=plain`))?.song;
    if (!song) return undefined;
    const credits = {
      writers: names(song.writer_artists),
      producers: names(song.producer_artists),
      mixers: names(
        song.custom_performances
          ?.filter((p) => p.label === "Mixing Engineer")
          .flatMap((p) => p.artists ?? []),
      ),
      samples: (song.song_relationships ?? [])
        .filter((r) => r.relationship_type === "samples")
        .flatMap((r) => r.songs ?? [])
        .flatMap((s) =>
          s.title && s.primary_artist?.name
            ? [{ title: s.title, artist: s.primary_artist.name }]
            : [],
        ),
    };
    if (!Object.values(credits).some((list) => list.length > 0)) return null;
    const url = song.url?.startsWith("https://genius.com/") ? song.url : "https://genius.com/";
    return { ...credits, source: { name: "Genius", url } };
  } catch {
    return undefined;
  }
}
