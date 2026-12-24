/** Frozen moments of an artist's page: readable like the rest of the profile, taken by the user (see core's moments/service.ts). */
import type { ArtistMoment } from "@scrobbler/types";
import { Hono } from "hono";
import type { AppEnv } from "../../env.ts";
import { jsonBody } from "../../http/errors.ts";
import { readableUser, requireUserOrSession } from "../../http/require-user.ts";

const toWire = (m: ArtistMoment) => ({
  id: m.id,
  artist: m.artistName,
  capturedAt: m.capturedAt,
  photo: m.photo,
  listenCount: m.listenCount,
  trackCount: m.trackCount,
  firstListenedAt: m.firstListenedAt,
  firstTrack: m.firstTrack,
  lastListenedAt: m.lastListenedAt,
  lastTrack: m.lastTrack,
  topTracks: m.topTracks,
});

export const momentRoutes = new Hono<AppEnv>()
  .get("/users/:userName/artists/:artistName/moments", async (c) => {
    const user = await readableUser(c, c.req.param("userName"));
    const artist = c.req.param("artistName");
    const moments = await c.var.services.moments.list(user, artist);
    return c.json({ userName: user.name, artist, moments: moments.map(toWire) });
  })
  .post("/me/artist-moments", async (c) => {
    // Read anew: a token's user is remembered for a minute, and the copy must see the latest listens.
    const user = await c.var.services.users.requireByName((await requireUserOrSession(c)).name);
    const body = (await jsonBody(c)) as { artist?: unknown; photo?: unknown } | null;
    return c.json(
      toWire(await c.var.services.moments.capture(user, body?.artist, body?.photo)),
      201,
    );
  });
