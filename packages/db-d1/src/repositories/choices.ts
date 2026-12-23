import type { ArtistChoiceRepository } from "@scrobbler/core";
import type { ArtistChoice } from "@scrobbler/types";
import type { D1Like } from "../d1.ts";

/** Bumps hidden_version only when the artist enters or leaves the hidden set. Runs before the change, in its batch. */
const bump = (hides: 0 | 1) =>
  `UPDATE users SET hidden_version = hidden_version + 1 WHERE id = ?1
     AND ${hides} <> EXISTS (SELECT 1 FROM artist_choices WHERE user_id = ?1 AND artist = ?2 AND choice = 'hidden')`;

export function d1Choices(db: D1Like): ArtistChoiceRepository {
  return {
    async all(userId) {
      const { results } = await db
        .prepare("SELECT artist, choice FROM artist_choices WHERE user_id = ?1")
        .bind(userId)
        .all<{ artist: string; choice: ArtistChoice }>();
      return new Map(results.map((r) => [r.artist, r.choice]));
    },

    async set(userId, artist, choice, at) {
      await db.batch([
        db.prepare(bump(choice === "hidden" ? 1 : 0)).bind(userId, artist),
        db
          .prepare(
            `INSERT INTO artist_choices (user_id, artist, choice, decided_at) VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT (user_id, artist) DO UPDATE SET choice = excluded.choice, decided_at = excluded.decided_at`,
          )
          .bind(userId, artist, choice, at),
      ]);
    },

    async clear(userId, artist) {
      await db.batch([
        db.prepare(bump(0)).bind(userId, artist),
        db
          .prepare("DELETE FROM artist_choices WHERE user_id = ?1 AND artist = ?2")
          .bind(userId, artist),
      ]);
    },
  };
}
