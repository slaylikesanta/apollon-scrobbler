/**
 * No request waits longer than this: past it, the page shows its error screen (with a retry) instead of a
 * load that never ends. The API answers outdated statistics from its cache, so only a cold first computation
 * of a large history comes near it.
 */
export const REQUEST_TIMEOUT_MS = 25_000;

/** The caller's signal, if any, combined with the timeout. */
export function withTimeout(
  signal: AbortSignal | null | undefined,
  ms = REQUEST_TIMEOUT_MS,
): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

/** Rejects with the signal's reason once it aborts (to race work that does not follow the signal). */
export function aborted(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    if (signal.aborted) reject(signal.reason);
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}
