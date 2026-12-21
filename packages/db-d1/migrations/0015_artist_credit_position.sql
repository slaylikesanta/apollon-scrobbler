-- The position of each artist in its joint credit (0 = the first credited artist), so an album heard under
-- "Taylor Swift, Ice Spice" is filed with Taylor Swift's. NULL for rows written before the column existed:
-- `backfill-credits --rebuild` (apps/api/scripts/turso.ts) fills it.
ALTER TABLE artist_credits ADD COLUMN pos INTEGER;
