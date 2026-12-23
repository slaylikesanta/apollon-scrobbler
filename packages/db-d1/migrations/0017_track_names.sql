-- The spelling each track title is stored under, per artist: "HIGH" and "High" share a track key (core's trackKey: case,
-- quote style and spacing ignored) under their first credited artist's spelling key (core's artistKey), so a new listen
-- under any capitalisation joins the title the library already uses. The spelling with the most capitals is kept.
-- Global, like album_names. Filled at ingest and by the `dedupe-tracks` maintenance command.
CREATE TABLE track_names (
  artist_key TEXT NOT NULL,
  track_key  TEXT NOT NULL,
  track      TEXT NOT NULL,
  PRIMARY KEY (artist_key, track_key)
) STRICT, WITHOUT ROWID;
