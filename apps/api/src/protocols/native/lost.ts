/** Artists a user lost sight of, readable like the rest of the profile, and what they decide about each (see core's lost/service.ts). */
import type { LostArtist } from "@scrobbler/types";
import { Hono } from "hono";
import type { AppEnv } from "../../env.ts";
import { jsonBody } from "../../http/errors.ts";
import { readableUser, requireUserOrSession } from "../../http/require-user.ts";

const toWire = (a: LostArtist) => ({
  artist: a.artistName,
  listenCount: a.listenCount,
  firstListenedAt: a.firstListenedAt,
  firstTrack: a.firstTrack,
  lastListenedAt: a.lastListenedAt,
  lastTrack: a.lastTrack,
});

export const lostRoutes = new Hono<AppEnv>()
  .get("/users/:userName/lost-artists", async (c) => {
    const user = await readableUser(c, c.req.param("userName"));
    const { years, minListens, remaining, next, artists } = await c.var.services.lost.waiting(user);
    return c.json({
      userName: user.name,
      years,
      minListens,
      remaining,
      next: next && toWire(next),
      artists: artists.map(toWire),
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
