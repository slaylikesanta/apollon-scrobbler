/**
 * Moving listens in and out: the JSON export walks the history with the API's "before" cursor, 1000 at a
 * time (the API's page limit), and an import sends listens in batches of 1000 (the API's submit limit).
 * Both take the endpoints they need, so tests pass a fake. The cursor is strict, as ListenBrainz's max_ts,
 * the same as the history page.
 */
import type { Listen, ListensPage } from "../../api/index.ts";
import { batches } from "../import/lastfm.ts";

/** Most listens one GET returns. */
export const BATCH = 1000;

export async function collectListens(
  list: (q: {
    before?: number;
    limit: number;
  }) => Promise<Pick<ListensPage, "listens" | "oldestListenedAt">>,
  onProgress: (count: number) => void = () => {},
): Promise<Listen[]> {
  const all: Listen[] = [];
  let before: number | undefined;
  for (;;) {
    const page = await list(before === undefined ? { limit: BATCH } : { before, limit: BATCH });
    all.push(...page.listens);
    onProgress(all.length);
    const last = page.listens.at(-1);
    if (!last || page.oldestListenedAt === null || last.listenedAt <= page.oldestListenedAt)
      return all;
    before = last.listenedAt;
  }
}

export async function sendInBatches<T>(
  items: T[],
  submit: (batch: T[]) => Promise<{ inserted: number }>,
  onProgress: (sent: number) => void = () => {},
): Promise<{ inserted: number; skipped: number }> {
  let inserted = 0;
  let sent = 0;
  for (const batch of batches(items)) {
    inserted += (await submit(batch)).inserted;
    sent += batch.length;
    onProgress(sent);
  }
  return { inserted, skipped: items.length - inserted };
}

/** "apollon-dereje-2026-12-21.json". */
export const exportFileName = (owner: string, now = new Date()) =>
  `apollon-${owner}-${now.toISOString().slice(0, 10)}.json`;
