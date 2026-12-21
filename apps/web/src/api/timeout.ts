/**
 * No request waits longer than this: past it, the page shows its error screen (with a retry) instead of a
 * load that never ends. The API answers outdated statistics from its cache, so only a cold first computation
 * of a large history comes near it.
 */
export const REQUEST_TIMEOUT_MS = 25_000;

/**
 * Runs `work` with a signal that aborts after `ms` (or when the caller's `signal` does), and rejects at the
 * deadline even if `work` ignores its signal (a service binding may). The timer and listeners are cleared as
 * soon as `work` settles: on Workers nothing may outlive the request that created it.
 */
export async function withDeadline<T>(
  work: (signal: AbortSignal) => Promise<T>,
  signal?: AbortSignal | null,
  ms = REQUEST_TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort();
  signal?.addEventListener("abort", abort, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    const fail = () => reject(controller.signal.reason);
    controller.signal.addEventListener("abort", fail, { once: true });
    timer = setTimeout(
      () => controller.abort(new DOMException("The request timed out.", "TimeoutError")),
      ms,
    );
  });
  try {
    return await Promise.race([work(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
