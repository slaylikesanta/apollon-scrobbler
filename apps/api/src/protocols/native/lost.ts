/** Artists the signed-in user lost sight of, one at a time, and what they decide about each (see core's lost/service.ts). */
import { Hono } from "hono";
import type { AppEnv } from "../../env.ts";
import { jsonBody } from "../../http/errors.ts";
import { requireUserOrSession } from "../../http/require-user.ts";

export const lostRoutes = new Hono<AppEnv>()
  .get("/me/lost-artists", async (c) => {
    const user = await requireUserOrSession(c);
    const { years, minListens, remaining, next } = await c.var.services.lost.next(user);
    return c.json({
      years,
      minListens,
      remaining,
      next: next && {
        artist: next.artistName,
        listenCount: next.listenCount,
        firstListenedAt: next.firstListenedAt,
        firstTrack: next.firstTrack,
        lastListenedAt: next.lastListenedAt,
        lastTrack: next.lastTrack,
      },
    });
  })
  .put("/me/artist-choices", async (c) => {
    const user = await requireUserOrSession(c);
    const body = (await jsonBody(c)) as { artist?: unknown; choice?: unknown } | null;
    await c.var.services.lost.choose(user, body?.artist, body?.choice);
    return c.body(null, 204);
  })
  .delete("/me/artist-choices", async (c) => {
    const user = await requireUserOrSession(c);
    await c.var.services.lost.reset(user, c.req.query("artist"));
    return c.body(null, 204);
  });
