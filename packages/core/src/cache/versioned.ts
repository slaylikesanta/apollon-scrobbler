import type { Cache } from "../ports/index.ts";

/** Runs work after the response has been sent (a Worker's `waitUntil`). */
export type Defer = (work: Promise<unknown>) => void;

interface Entry<T> {
  /** The data version the value was computed for (users.data_version, or "any"). */
  v: number | string;
  value: T;
}

/** Keys being recomputed in the background by this isolate, so concurrent requests start one refresh, not one each. */
const refreshing = new Set<string>();

export interface VersionedOptions<T> {
  cache: Cache;
  /** The key, without the version: a new version replaces the entry instead of adding one. */
  key: string;
  version: number | string;
  ttlSeconds: number;
  compute: () => Promise<T>;
  /** Given, a value computed for an older version is answered at once and refreshed in the background. */
  defer?: Defer | undefined;
}

/**
 * Stale-while-revalidate keyed by data version. Every new listen bumps the version: with the version in the key
 * (as before), each listen threw every cached statistic away and the next page view paid for full-history scans.
 * Here the last result stays answerable; only its recomputation waits on the database, after the response.
 * Without `defer` (tests, scripts), an outdated entry is recomputed before answering, so results are exact.
 * `null` results are not stored: random names must not turn into cache writes.
 */
export async function versioned<T>(o: VersionedOptions<T>): Promise<T> {
  const hit = await o.cache.get<Entry<T>>(o.key);
  if (hit && hit.v === o.version) return hit.value;
  const refresh = async () => {
    const value = await o.compute();
    if (value !== null) await o.cache.set<Entry<T>>(o.key, { v: o.version, value }, o.ttlSeconds);
    return value;
  };
  if (hit && o.defer) {
    if (!refreshing.has(o.key)) {
      refreshing.add(o.key);
      o.defer(
        refresh()
          .catch(() => undefined) // The stale value keeps being served; the next request retries.
          .finally(() => refreshing.delete(o.key)),
      );
    }
    return hit.value;
  }
  return refresh();
}
