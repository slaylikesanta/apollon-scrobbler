// Not ./index.ts: that pulls in the Worker transport, and this file is unit tested.
import { isNotFound } from "@scrobbler/client";

/**
 * The API answers 404 for an artist, album or track with no listen in the range (a period without it):
 * the screens show it as empty instead of an error page; other errors still throw.
 */
export async function orEmpty<T>(request: Promise<T>, empty: () => T): Promise<T> {
  try {
    return await request;
  } catch (e) {
    if (isNotFound(e)) return empty();
    throw e;
  }
}
