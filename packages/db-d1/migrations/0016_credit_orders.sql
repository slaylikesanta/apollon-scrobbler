-- The order a joint credit is kept in: "Faussaire BTB & Immullvad" and "Immullvad & Faussaire BTB" share the key
-- (core's creditKey: the artists' spelling keys, sorted), so a listen under either order joins the credit the library
-- already uses and a track stays one track. Global, like artist_spellings. Filled at ingest and by the
-- `dedupe-credit-order` maintenance command.
CREATE TABLE credit_orders (
  key    TEXT PRIMARY KEY,
  credit TEXT NOT NULL
) STRICT, WITHOUT ROWID;
