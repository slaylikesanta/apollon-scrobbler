/**
 * Loved tracks and the obsession for ListenBrainz clients (a player's heart button).
 *
 * Loved tracks follow ListenBrainz's feedback API (POST /1/feedback/recording-feedback, GET
 * /1/feedback/user/<name>/get-feedback, .../get-feedback-for-recording), with one difference: this server knows a
 * track by its artist and title, not by a recording MSID or MBID, so a request names it: `artist_name`,
 * `track_name` and optionally `release_name`, either in the body itself or in a `track_metadata` object as a
 * submitted listen has; a `recording_msid` sent along is ignored. Score 1 loves, 0 removes it; there is no "hate"
 * (-1). The obsession has no ListenBrainz equivalent: /1/obsession is this server's own (POST sets it, or clears
 * it with `"active": false`; DELETE clears it too).
 */
import { ApiError, type TrackRef } from "@scrobbler/core";
import type { FavouriteTrack } from "@scrobbler/types";
import { Hono } from "hono";
import type { AppEnv } from "../../env.ts";
import { jsonBody } from "../../http/errors.ts";
import { readableUser, requireUser } from "../../http/require-user.ts";

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

/** The track a request names, in its `track_metadata` or in the request itself, as core's track reference. */
function trackRef(source: unknown): TrackRef {
  const body = record(source);
  const meta = body.track_metadata === undefined ? body : record(body.track_metadata);
  if (meta.artist_name === undefined || meta.track_name === undefined)
    throw ApiError.badRequest(
      "artist_name and track_name are required: this server knows a track by its names, not by a recording MSID or MBID.",
    );
  const info = record(meta.additional_info);
  return {
    artist: meta.artist_name,
    track: meta.track_name,
    album: meta.release_name,
    mbids: { recording: info.recording_mbid, release: info.release_mbid },
  };
}

const trackMetadata = (t: FavouriteTrack) => ({
  artist_name: t.artistName,
  track_name: t.trackName,
  release_name: t.releaseName,
});

export const favouriteRoutes = new Hono<AppEnv>()
  .post("/feedback/recording-feedback", async (c) => {
    const user = await requireUser(c);
    const body = record(await jsonBody(c));
    const ref = trackRef(body);
    if (body.score === 1) await c.var.services.favourites.love(user, ref);
    else if (body.score === 0) await c.var.services.favourites.unlove(user, ref.artist, ref.track);
    else throw ApiError.badRequest("score must be 1 (love) or 0 (remove).");
    return c.json({ status: "ok" });
  })
  .get("/feedback/user/:user_name/get-feedback", async (c) => {
    const user = await readableUser(c, c.req.param("user_name"));
    const { count, offset } = c.req.query();
    const page = await c.var.services.favourites.loved(user, { limit: count, offset });
    const feedback = page.items.map((t) => ({
      created: t.at,
      recording_mbid: t.recordingMbid,
      recording_msid: null,
      score: 1,
      track_metadata: trackMetadata(t),
      user_id: user.name,
    }));
    return c.json({
      count: feedback.length,
      feedback,
      offset: Math.max(Number(offset ?? 0) || 0, 0),
      total_count: page.total,
    });
  })
  .get("/feedback/user/:user_name/get-feedback-for-recording", async (c) => {
    const user = await readableUser(c, c.req.param("user_name"));
    const ref = trackRef(c.req.query());
    const at = await c.var.services.favourites.lovedAt(user, ref.artist, ref.track);
    return c.json({
      feedback: [
        {
          created: at,
          recording_mbid: null,
          recording_msid: null,
          score: at === null ? 0 : 1,
          track_metadata: {
            artist_name: ref.artist,
            track_name: ref.track,
            release_name: null,
          },
          user_id: user.name,
        },
      ],
    });
  })
  .get("/obsession", async (c) => {
    const user = await requireUser(c);
    const t = await c.var.services.favourites.obsession(user);
    return c.json({
      payload: {
        user_id: user.name,
        obsession: t ? { since: t.at, track_metadata: trackMetadata(t) } : null,
      },
    });
  })
  .post("/obsession", async (c) => {
    const user = await requireUser(c);
    const body = record(await jsonBody(c));
    if (body.active === false) await c.var.services.favourites.clearObsession(user);
    else await c.var.services.favourites.setObsession(user, trackRef(body));
    return c.json({ status: "ok" });
  })
  .delete("/obsession", async (c) => {
    const user = await requireUser(c);
    await c.var.services.favourites.clearObsession(user);
    return c.json({ status: "ok" });
  });
