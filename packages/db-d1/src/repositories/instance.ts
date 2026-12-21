import type { InstanceRepository } from "@scrobbler/core";
import type { D1Like } from "../d1.ts";

export function d1Instance(db: D1Like): InstanceRepository {
  return {
    async hasUsersAndSetting(key) {
      // Both are single index lookups (users by rowid, settings by key): 2 rows read at most.
      const row = await db
        .prepare(
          "SELECT EXISTS (SELECT 1 FROM users) AS has_users, (SELECT value FROM instance_settings WHERE key = ?1) AS value",
        )
        .bind(key)
        .first<{ has_users: number; value: string | null }>();
      return [row?.has_users === 1, row?.value ?? null];
    },
    async setSetting(key, value) {
      await db
        .prepare(
          "INSERT INTO instance_settings (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
        )
        .bind(key, value)
        .run();
    },
    async owner() {
      const row = await db
        // min(rowid) reads one row from the end of the b-tree, then one rowid lookup: no scan.
        .prepare("SELECT id, name FROM users WHERE id = (SELECT min(id) FROM users)")
        .first<{ id: number; name: string }>();
      return row ? { id: row.id, name: row.name } : null;
    },
  };
}
