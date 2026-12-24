-- A frozen moment of an artist's page: what it said when the user pressed the button. Every figure is a copy, so later
-- listens, merges or renames change nothing here. `top_tracks` is a JSON array of { artist, track, album, listenCount },
-- `photo` the address of the picture the page showed.
CREATE TABLE artist_moments (
  id                INTEGER PRIMARY KEY,
  user_id           INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  artist            TEXT    NOT NULL,
  captured_at       INTEGER NOT NULL,
  photo             TEXT,
  listen_count      INTEGER NOT NULL,
  track_count       INTEGER NOT NULL,
  first_listened_at INTEGER,
  first_track       TEXT,
  last_listened_at  INTEGER,
  last_track        TEXT,
  top_tracks        TEXT    NOT NULL
) STRICT;

-- An artist's moments, newest first.
CREATE INDEX artist_moments_user_artist ON artist_moments (user_id, artist, captured_at);
