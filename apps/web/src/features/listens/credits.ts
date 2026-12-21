import { splitArtistCredit } from "@scrobbler/core";

/**
 * "Sickboyrari & Krisu" → ["Sickboyrari", " & ", "Krisu"]: each credited artist (as the stats count them)
 * with the separators between them kept as written.
 */
export function creditParts(credit: string): { text: string; artist?: string }[] {
  const artists = splitArtistCredit(credit);
  if (artists.length < 2) return [{ text: credit, artist: credit }];
  const parts: { text: string; artist?: string }[] = [];
  let rest = credit;
  for (const artist of artists) {
    const at = rest.toLowerCase().indexOf(artist.toLowerCase());
    if (at < 0) return [{ text: credit, artist: credit }];
    if (at > 0) parts.push({ text: rest.slice(0, at) });
    parts.push({ text: rest.slice(at, at + artist.length), artist });
    rest = rest.slice(at + artist.length);
  }
  if (rest) parts.push({ text: rest });
  return parts;
}
