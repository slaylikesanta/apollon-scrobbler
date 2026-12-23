-- The fullest credit known for a track, per first credited artist (core's artistKey) and title (core's trackKey):
-- services often name the lead artist alone ("Drake" for "Drake, Future & Molly Santana"), and such listens take
-- this credit, so they count for every artist of the track. album_key is the album (core's albumKey, '' when
-- unknown) the credit was heard on: only listens of that album, or without one, take it; NULL when listens of both
-- credits showed they are one track. Filled at ingest and by the `dedupe-guests` maintenance command.
CREATE TABLE track_credits (
  artist_key TEXT NOT NULL,
  track_key  TEXT NOT NULL,
  credit     TEXT NOT NULL,
  album_key  TEXT,
  PRIMARY KEY (artist_key, track_key)
) STRICT, WITHOUT ROWID;
