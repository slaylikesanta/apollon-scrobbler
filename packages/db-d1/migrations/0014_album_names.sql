-- The name each album is stored under, per artist: every edition and capitalisation of one album ("Midnights",
-- "Midnights (3am Edition)", "midnights") shares an album key (core's albumKey) under its first credited artist's
-- spelling key (core's artistKey), so a new listen under any of them joins the name the library already uses.
-- Global, like artist_spellings. Filled at ingest and by the `dedupe-albums` maintenance command, which also picks
-- the fullest edition as the name.
CREATE TABLE album_names (
  artist_key TEXT NOT NULL,
  album_key  TEXT NOT NULL,
  album      TEXT NOT NULL,
  PRIMARY KEY (artist_key, album_key)
) STRICT, WITHOUT ROWID;
