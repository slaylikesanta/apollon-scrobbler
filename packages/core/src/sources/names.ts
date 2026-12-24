/**
 * Where a listen was played and what sent it, from what clients leave in `additional_info` (ListenBrainz:
 * `music_service` is the platform's domain, `music_service_name` its name, `media_player` the player,
 * `submission_client` the sender). One platform arrives under several spellings ("music.youtube.com",
 * "YouTube Music"): they are counted as one.
 */

/** Platforms by their domain. The web front names a listen's platform the same way (features/listens/source.ts). */
const PLATFORMS: Record<string, string> = {
  "spotify.com": "Spotify",
  "music.apple.com": "Apple Music",
  "music.youtube.com": "YouTube Music",
  "youtube.com": "YouTube",
  "last.fm": "Last.fm",
  "deezer.com": "Deezer",
  "soundcloud.com": "SoundCloud",
  "bandcamp.com": "Bandcamp",
  "tidal.com": "Tidal",
};

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** The platform's name: the one the client gives, else the one its domain is known by, else the domain, else the player. */
export function platformName(
  service: unknown,
  serviceName: unknown,
  player: unknown,
): string | null {
  const named = text(serviceName);
  if (named) return named;
  const domain = text(service)?.replace(/^www\./, "") ?? null;
  if (domain) return PLATFORMS[domain] ?? domain;
  return text(player);
}

/** What `clientName` gives for a listen that came from an export file rather than from a player. */
export const IMPORT_CLIENT = "import";

/** The sender as it names itself; every import of an export ("Spotify Extended Streaming History import") is one. */
export function clientName(client: unknown): string | null {
  const name = text(client);
  if (!name) return null;
  return /\bimport\b/i.test(name) ? IMPORT_CLIENT : name;
}
