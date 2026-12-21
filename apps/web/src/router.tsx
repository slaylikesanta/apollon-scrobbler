import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen.ts";
import { NotFound, PagePending, RouteError } from "./features/errors/index.ts";

export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: "intent",
    // Hovering links preloads their data: keep it (and visited pages) for a while instead of asking again.
    defaultPreloadStaleTime: 120_000,
    defaultStaleTime: 60_000,
    defaultNotFoundComponent: NotFound,
    defaultErrorComponent: RouteError,
    // A page whose data takes more than a moment shows that it is loading instead of a frozen screen.
    defaultPendingComponent: PagePending,
    defaultPendingMs: 400,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
