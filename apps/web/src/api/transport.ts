/**
 * How a request reaches the API. In the browser it is a same-origin fetch (the session cookie goes along);
 * on the server it goes straight to the API Worker with the incoming request's cookie.
 */
import type { Transport } from "@scrobbler/client";
import { type ApiTarget, forwardToApi } from "../edge/proxy.ts";
import { withDeadline } from "./timeout.ts";

/** The server side: one transport per incoming request, carrying its cookie and its origin. */
export function serverTransport(incoming: Request, target: ApiTarget): Transport {
  const cookie = incoming.headers.get("cookie");
  return (path, init) => {
    const headers = new Headers(init?.headers);
    if (cookie) headers.set("cookie", cookie);
    return withDeadline(
      (signal) =>
        forwardToApi(
          new Request(new URL(path, incoming.url), { ...init, headers, signal }),
          target,
        ),
      init?.signal,
    );
  };
}

/** The browser side. A read cut short (network blip, Worker restarting during a deploy) is tried again once. */
export const browserTransport: Transport = async (path, init) => {
  const request = () =>
    withDeadline(
      (signal) => fetch(path, { credentials: "same-origin", ...init, signal }),
      init?.signal,
    );
  const method = (init?.method ?? "GET").toUpperCase();
  if (method !== "GET") return request();
  try {
    const response = await request();
    if (![502, 503, 504].includes(response.status)) return response;
  } catch (e) {
    // A deadline already waited long enough; a page left by the user needs no retry either.
    if (init?.signal?.aborted || (e instanceof DOMException && e.name === "TimeoutError")) throw e;
  }
  await new Promise((r) => setTimeout(r, 400));
  return request();
};
