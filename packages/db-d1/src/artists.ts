/**
 * SQL pieces for artist-level stats: a listen counts for every artist of its credit (see
 * migrations/0005_artist_credits.sql). Credits without a row in artist_credits are their own artist.
 */

/** FROM clause: one row per (listen, artist). */
export const ARTIST_LISTENS = "listens LEFT JOIN artist_credits ON credit = artist_name";

/** The artist a row of ARTIST_LISTENS counts for. */
export const ARTIST = "coalesce(artist, artist_name)";

/**
 * WHERE fragment matching every listen credited to the artist bound at `?n`, joint credits included.
 * Each IN value is looked up through the (user_id, artist_name, listened_at) index.
 */
export const creditedTo = (n: number) =>
  `artist_name IN (SELECT ?${n} UNION SELECT credit FROM artist_credits WHERE artist = ?${n})`;

/**
 * WHERE fragment matching the listens whose first credited artist is the one bound at `?n`: their own credit and
 * the joint credits they lead. Tracks and albums are that artist's (see ALBUM_ARTIST), so a homonym they are only
 * a guest of ("VBV" by "ImMullvad, Faussaire BTB") stays out of their track's page, as it does in the tops.
 */
export const ledBy = (n: number) =>
  `artist_name IN (SELECT ?${n} UNION SELECT credit FROM artist_credits WHERE artist = ?${n} AND pos = 0)`;

/**
 * Albums are their first credited artist's: FROM clause with that artist joined (`album_lead`), and the artist an album
 * row counts for. "Midnights" heard under "Taylor Swift, Ice Spice" is Taylor Swift's Midnights.
 */
export const ALBUM_LISTENS =
  "listens LEFT JOIN (SELECT credit AS album_credit, artist AS album_lead FROM artist_credits WHERE pos = 0) ON album_credit = artist_name";
export const ALBUM_ARTIST = "coalesce(album_lead, artist_name)";

/**
 * WHERE fragment leaving out the listens of artists the user (bound at `?1`) hid, and of every joint credit naming one
 * ("X & Y" when X is hidden). It goes in every read that names an artist, album or track; reads that only count
 * listens, time or days keep them. The list is read once per statement, whatever the number of listens.
 */
export const VISIBLE = `artist_name NOT IN (
  SELECT h.artist FROM artist_choices h WHERE h.user_id = ?1 AND h.choice = 'hidden'
  UNION ALL
  SELECT c.credit FROM artist_choices h JOIN artist_credits c ON c.artist = h.artist WHERE h.user_id = ?1 AND h.choice = 'hidden'
)`;

/** Statement adding the (credit, artist, position) triples of new joint credits, bound as one JSON parameter. */
export const INSERT_CREDITS_SQL = `INSERT OR IGNORE INTO artist_credits (credit, artist, pos)
SELECT json_extract(j.value, '$[0]'), json_extract(j.value, '$[1]'), json_extract(j.value, '$[2]') FROM json_each(?1) AS j`;
