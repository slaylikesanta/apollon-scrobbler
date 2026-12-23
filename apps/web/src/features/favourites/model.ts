/** What the favourites page opens with, from the obsession of the moment (no I/O, no UI). */
import { formatDays } from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import { strong } from "../../ui/kit/statement.ts";
import { explorerPath } from "../paths/index.ts";

/** How long an obsession has lasted, in whole days (one at least). */
export const daysSince = (since: number, now = Date.now() / 1000) =>
  Math.max(1, Math.floor((now - since) / 86_400));

/**
 * The sentence the page opens with: the obsession, its artist and how long it has lasted, the track
 * and the artist as links. "Ton obsession du moment : honeybee, par Olivia Rodrigo, depuis 18 jours."
 */
export function obsessionStatement(
  o: { track: string; artist: string; since?: number | null },
  now = Date.now() / 1000,
): string {
  const track = strong(
    o.track,
    explorerPath({ periode: "all_time", artiste: o.artist, titre: o.track }),
  );
  const artist = strong(o.artist, explorerPath({ periode: "all_time", artiste: o.artist }));
  return o.since
    ? m.favourites_statement({ track, artist, days: strong(formatDays(daysSince(o.since, now))) })
    : m.favourites_statement_plain({ track, artist });
}
