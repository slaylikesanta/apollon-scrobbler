/**
 * Where a listen was played and what sent it, from what the client left in `extra`: the platform ("YouTube
 * Music") and the sender ("iPhone", "Web", "Import"), as short names for a row.
 */

/** Platforms the listens name by their domain (`music_service`). */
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

/** Senders, by the name they give themselves (`submission_client`). */
const SENDERS: Record<string, string> = {
  "Web Scrobbler": "Web",
  // The YouTube Music tweak on the iPhone.
  "YTMusic Last.fm": "iPhone",
};

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

export interface ListenSource {
  platform: string | null;
  sender: string | null;
  /** Both in full, as the client wrote them: "music.youtube.com · YTMusic Last.fm". */
  detail: string;
}

/** The platform's name: the one the client gives, else the one its domain is known by, else the domain. */
function platformOf(extra: Record<string, unknown>): string | null {
  const named = text(extra["music_service_name"]);
  if (named) return named;
  const domain = text(extra["music_service"])?.replace(/^www\./, "") ?? null;
  if (domain) return PLATFORMS[domain] ?? domain;
  return text(extra["media_player"]);
}

/** The sender's short name; an import of an export ("Spotify Extended Streaming History import") is "Import". */
function senderOf(extra: Record<string, unknown>, imported: string): string | null {
  const client = text(extra["submission_client"]);
  if (!client) return null;
  if (/\bimport\b/i.test(client)) return imported;
  return SENDERS[client] ?? client;
}

/** A sender's short name, as rows and the sources screen show it; the API's "import" is every import. */
export const senderName = (client: string, imported: string) =>
  client === "import" ? imported : (SENDERS[client] ?? client);

/** Null when the listen says neither. `imported` is the word for an import, in the reader's language. */
export function listenSource(
  extra: Record<string, unknown> | undefined,
  imported: string,
): ListenSource | null {
  if (!extra) return null;
  const platform = platformOf(extra);
  const sender = senderOf(extra, imported);
  if (!platform && !sender) return null;
  const detail = [text(extra["music_service"]) ?? platform, text(extra["submission_client"])]
    .filter(Boolean)
    .join(" · ");
  return { platform, sender: sender === platform ? null : sender, detail };
}
