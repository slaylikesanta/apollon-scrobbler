/**
 * Every request to the web Worker: API paths are relayed to the API Worker, /covers finds artwork,
 * everything else is rendered by SvelteKit in the visitor's language (Paraglide).
 */
// Material's components come out of the server drawn, instead of empty until the page's script runs.
import "material/ssr/svelte";
import type { Handle } from "@sveltejs/kit/hooks";
import { getRequestEvent } from "$app/server";
import { apiWith, serverTransport } from "./api/index.ts";
import { createCatalogue } from "./edge/catalogue.ts";
import { COVERS_PATH, handleCovers } from "./edge/covers.ts";
import { apiTarget, type WebEnv } from "./edge/env.ts";
import { instanceOwner } from "./edge/owner.ts";
import { forwardToApi, isApiPath } from "./edge/proxy.ts";
import { workerEnv } from "./edge/runtime.ts";
import { offsetFromCookie, readOffsetFrom } from "./lib/timezone.ts";
import { formerPath } from "./features/paths/index.ts";
import { paraglideMiddleware } from "./paraglide/server.js";

// Formatting on the server follows the offset of the request being rendered.
readOffsetFrom(() => getRequestEvent().locals.utcOffset);

export const handle: Handle = async ({ event, resolve }) => {
  const env: WebEnv = event.platform?.env ?? (await workerEnv());
  const { pathname } = event.url;
  if (pathname === COVERS_PATH) {
    return handleCovers(event.request, {
      bucket: env.ARTWORK,
      cache: (globalThis.caches as { default?: Cache } | undefined)?.default,
    });
  }
  const target = apiTarget(env);
  if (isApiPath(pathname)) return forwardToApi(event.request, target);

  // The addresses were in French once: those still lead to their page.
  const renamed = formerPath(pathname, event.url.searchParams);
  if (renamed) return new Response(null, { status: 308, headers: { location: renamed } });

  event.locals.api = apiWith(serverTransport(event.request, target));
  event.locals.catalogue = createCatalogue(
    { bucket: env.ARTWORK, geniusToken: env.GENIUS_TOKEN },
    (work) => event.platform?.ctx?.waitUntil(work),
  );
  event.locals.utcOffset = offsetFromCookie(event.request.headers.get("cookie"));
  event.locals.owner = await instanceOwner(() => event.locals.api.instance.get());

  // Pages render in the visitor's language (cookie, then the browser's preference, then French). The
  // strategy reads no locale from the URL, so the request passes through unchanged (Kit's is read-only).
  return paraglideMiddleware(event.request, ({ locale }) =>
    resolve(event, {
      transformPageChunk: ({ html }) => html.replace("%paraglide.lang%", locale),
    }),
  );
};
