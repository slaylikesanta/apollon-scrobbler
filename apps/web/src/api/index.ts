/**
 * The API as the app uses it. Server loads get `locals.api` (built per request in hooks.server.ts);
 * the browser uses `api` for the owner's actions (love, delete, settings).
 */
import { createEndpoints, createHttp, type Transport } from "@scrobbler/client";
import { browserTransport } from "./transport.ts";

export const apiWith = (transport: Transport) => createEndpoints(createHttp(transport));
export type Api = ReturnType<typeof apiWith>;

/** The browser's API (same origin). Never call it during server rendering. */
export const api: Api = apiWith(browserTransport);

export { ApiError, isNotFound, isUnauthorized } from "@scrobbler/client";
export type * from "@scrobbler/client";
export { orEmpty } from "./or-empty.ts";
export { serverTransport } from "./transport.ts";
