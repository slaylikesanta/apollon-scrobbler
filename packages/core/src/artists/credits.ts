import { artistKey } from "./names.ts";

/**
 * Splits an artist credit into the artists it names, so a joint listen counts for each of them:
 * "Peso Pluma & Estevan Plazola" → ["Peso Pluma", "Estevan Plazola"], "Jennie feat. Doechii" → both.
 *
 * Credits only carry names, so this is a heuristic, tuned to keep band names whole:
 * - "feat.", "ft.", "featuring", "with", "avec", "x", "vs." always separate artists;
 * - "&", "," and ", &" separate artists, unless the whole credit is a known band (KEEP_WHOLE) or a part after
 *   the first starts with "The" ("Bob Marley & The Wailers", "Tyler, The Creator") and is not a known artist
 *   of that form (THE_ARTISTS: "Future, Metro Boomin & The Weeknd" is three artists);
 * - "and", "et", "+", "/" never split ("Florence + The Machine", "AC/DC").
 * Single-artist credits come back as `[credit]`.
 */
const FEATURING = /\s+(?:feat\.?|ft\.?|featuring|with|avec|x|vs\.?)\s+/i;
const JOINT = /\s*,\s*&\s*|\s*&\s*|\s*,\s+/;

/** Bands whose names contain "&" or ",". Lowercase; extend when a band gets split by mistake. */
export const KEEP_WHOLE = new Set([
  "above & beyond",
  "belle & sebastian",
  "chase & status",
  "crosby, stills & nash",
  "crosby, stills, nash & young",
  "earth, wind & fire",
  "emerson, lake & palmer",
  "hall & oates",
  "daryl hall & john oates",
  "iron & wine",
  "mumford & sons",
  "peter, paul and mary",
  "simon & garfunkel",
  "years & years",
  "sam & dave",
  "ashford & simpson",
  "kool & the gang",
  "lady a",
  "brooks & dunn",
  "big & rich",
  "dan + shay",
  "florence + the machine",
  "sly & the family stone",
  "echo & the bunnymen",
  "of monsters and men",
  "blood, sweat & tears",
  "chico & rita",
  "angus & julia stone",
  "she & him",
  "matt & kim",
  "christine and the queens",
]);

/** Artists whose own name starts with "The": after "&" or "," they are a guest, not the rest of a band name. */
export const THE_ARTISTS = new Set([
  "the weeknd",
  "the marías",
  "the marias",
  "the kid laroi",
  "the chainsmokers",
  "the game",
  "the neighbourhood",
  "the 1975",
  "the notorious b.i.g.",
  "the alchemist",
  "the-dream",
  "the dream",
  "the rose",
  "the boyz",
  "the national",
]);

/** "& The Wailers": a part that completes a band name rather than naming another artist. */
const bandTail = (part: string) => /^the\s/i.test(part) && !THE_ARTISTS.has(part.toLowerCase());

function splitJoint(segment: string): string[] {
  if (KEEP_WHOLE.has(segment.toLowerCase())) return [segment];
  const parts = segment.split(JOINT).map((p) => p.trim());
  if (parts.length < 2 || parts.some((p) => p.length < 2) || parts.slice(1).some(bandTail))
    return [segment];
  return parts;
}

export function splitArtistCredit(credit: string): string[] {
  const name = credit.replace(/\s+/g, " ").trim();
  if (!name || KEEP_WHOLE.has(name.toLowerCase())) return [name];
  const artists: string[] = [];
  for (const segment of name.split(FEATURING)) {
    const s = segment.trim();
    if (!s) continue;
    for (const artist of splitJoint(s)) {
      if (!artists.some((a) => a.toLowerCase() === artist.toLowerCase())) artists.push(artist);
    }
  }
  return artists.length ? artists : [name];
}

/**
 * (credit, artist, position) triples for the credits that name several artists, position 0 being the first
 * credited artist; single-artist credits need none.
 */
export function creditPairs(credits: Iterable<string>): [string, string, number][] {
  const pairs: [string, string, number][] = [];
  const seen = new Set<string>();
  for (const credit of credits) {
    if (seen.has(credit)) continue;
    seen.add(credit);
    const artists = splitArtistCredit(credit);
    if (artists.length > 1) artists.forEach((a, i) => pairs.push([credit, a, i]));
  }
  return pairs;
}

/**
 * The same artists in any order share a key: "Faussaire BTB & Immullvad" and "Immullvad & Faussaire BTB" are one
 * credit, which the library keeps in the order it first (or most) saw. Undefined for a single-artist credit.
 */
export function creditKey(credit: string): string | undefined {
  const parts = splitArtistCredit(credit);
  if (parts.length < 2) return undefined;
  return [...new Set(parts.map(artistKey))].sort().join("\u0000");
}

/** Whether `full` names every artist of `credit` and more: "Drake, Future & Molly Santana" over "Drake". */
export function namesMore(full: string, credit: string): boolean {
  const all = new Set(splitArtistCredit(full).map(artistKey));
  const some = new Set(splitArtistCredit(credit).map(artistKey));
  return all.size > some.size && [...some].every((a) => all.has(a));
}
