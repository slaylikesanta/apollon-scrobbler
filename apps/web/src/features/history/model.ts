/** History grouped by the viewer's local day, newest first (no I/O, no UI). */
import type { Listen } from "../../api/index.ts";
import { localDate } from "../../lib/format/index.ts";

/** [["2026-12-21", [listens…]], …], keeping the order of `listens`. */
export function byDay(listens: Listen[]): [string, Listen[]][] {
  const groups: [string, Listen[]][] = [];
  for (const listen of listens) {
    const day = localDate(listen.listenedAt).toISOString().slice(0, 10);
    const last = groups.at(-1);
    if (last && last[0] === day) last[1].push(listen);
    else groups.push([day, [listen]]);
  }
  return groups;
}
