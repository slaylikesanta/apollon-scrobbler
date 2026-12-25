/** MusicBrainz's public API: about one request per second per client, and often "busy", so requests are paced. */
import type { Sleep } from "./remembered.ts";

const MUSICBRAINZ = "https://musicbrainz.org/ws/2";
/** MusicBrainz asks clients to identify themselves. */
const USER_AGENT = "Apollon-Scrobbler/1.0 ( https://github.com/slaylikesanta/apollon-scrobbler )";
const INTERVAL_MS = 1100;
const TIMEOUT_MS = 8000;
/** Pauses before asking again when the server is busy. */
export const BUSY_DELAYS_MS = [1500, 2500, 4000];

let next = 0;

/** One answer: `null` when MusicBrainz has nothing there (404), `undefined` when it could not answer. */
export async function musicbrainz(
  path: string,
  fetcher: typeof fetch,
  sleep: Sleep,
  retries: readonly number[] = BUSY_DELAYS_MS,
): Promise<Record<string, unknown> | null | undefined> {
  for (let attempt = 0; ; attempt++) {
    const wait = next - Date.now();
    next = Math.max(Date.now(), next) + INTERVAL_MS;
    if (wait > 0) await sleep(wait);
    try {
      const res = await fetcher(MUSICBRAINZ + path, {
        headers: { "user-agent": USER_AGENT, accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 404) return null;
      if (res.ok) return (await res.json()) as Record<string, unknown>;
      if (res.status !== 503 && res.status !== 429) return undefined;
    } catch {
      // Too slow, or no network: asked again like a busy server.
    }
    const delay = retries[attempt];
    if (delay === undefined) return undefined;
    await sleep(delay);
  }
}

/** A link from an artist, a release or a recording to something else. */
export interface Relation {
  type?: string;
  direction?: string;
  ended?: boolean;
  artist?: { id?: string; name?: string };
  url?: { resource?: string };
  work?: { relations?: Relation[] };
}

export const relationsOf = (entity: Record<string, unknown>) =>
  (Array.isArray(entity.relations) ? entity.relations : []) as Relation[];

/** The Wikidata item an entity is linked to: "Q16730480". */
export const wikidataId = (entity: Record<string, unknown>) =>
  relationsOf(entity)
    .filter((r) => r.type === "wikidata")
    .map((r) => /\/(Q\d+)$/.exec(r.url?.resource ?? "")?.[1])
    .find(Boolean);
