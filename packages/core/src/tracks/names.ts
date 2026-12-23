import { splitArtistCredit } from "../artists/credits.ts";

/**
 * Track titles that arrive in several capitalisations: "HIGH" from one player, "High" from another, "Les sirènes du
 * charbon" / "Les Sirènes Du Charbon". One artist's titles that only differ by case, quote style or spacing are one
 * track (`trackKey`), stored under the spelling with the most capitals: a stylised "HIGH" is the label's, "High" a
 * service's normalisation. Everything else counts: "(Remix)", "(feat. X)", accents and punctuation make another title.
 */

export function trackKey(track: string): string {
  return track
    .normalize("NFC")
    .replace(/[\u2018\u2019\u02bc`´]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const capitals = (name: string) => name.replace(/[^\p{Lu}]/gu, "").length;

/** Whether `track` replaces the stored spelling of the same title: only with strictly more capitals. */
export function outranksTrack(track: string, stored: string): boolean {
  return capitals(track) > capitals(stored);
}

/** The spelling a title is stored under: the most capitals, then the most listens. */
export function pickTrack(variants: readonly { name: string; listens: number }[]): string {
  const [best] = [...variants].sort(
    (a, b) =>
      capitals(b.name) - capitals(a.name) || b.listens - a.listens || a.name.localeCompare(b.name),
  );
  return best!.name;
}

const FEATURED = /\s*[([]\s*(?:feat|ft|featuring)\b\.?\s*([^()[\]]+)[)\]]/i;

/** "Ran To Atlanta (feat. Future & Molly Santana)" -> the title without its guests, and the guests. */
export function titleGuests(track: string): { title: string; guests: string[] } | undefined {
  const m = FEATURED.exec(track);
  const title = m && track.replace(m[0], "").trim();
  return m && title ? { title, guests: splitArtistCredit(m[1]!) } : undefined;
}

/**
 * Whether a title naming its guests is the plain title of the same lead artist. Not always: "Anti-Hero (feat.
 * Bleachers)" is another version of "Anti-Hero". It is when listens of the plain title credit those same guests
 * (`joint`), unless the plain title is mostly heard without them (`solo`: "Karma" is not its Ice Spice remix).
 */
export function isPlainTitle(n: { joint: number; solo: number; featured: number }): boolean {
  return n.joint > 0 && n.joint + n.featured > n.solo;
}
