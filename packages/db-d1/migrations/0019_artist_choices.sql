-- What a user decided about an artist they lost sight of: 'kept' (never suggested again) or 'hidden' (left out of
-- everything that names an artist, album or track, joint credits naming them included). Listens are never touched:
-- reads filter on this table (see src/artists.ts), so deleting a row brings everything back.
CREATE TABLE artist_choices (
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  artist     TEXT    NOT NULL,
  choice     TEXT    NOT NULL CHECK (choice IN ('kept', 'hidden')),
  decided_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, artist)
) STRICT, WITHOUT ROWID;

-- Every read that names artists looks up the hidden ones.
CREATE INDEX artist_choices_user_choice ON artist_choices (user_id, choice, artist);

-- Bumped when the set of hidden artists changes. Part of the stats cache keys, so a hidden artist leaves at once
-- (a new data_version alone may answer the previous result while it recomputes).
ALTER TABLE users ADD COLUMN hidden_version INTEGER NOT NULL DEFAULT 0;
