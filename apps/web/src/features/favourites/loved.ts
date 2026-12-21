/** Hearts on listen rows: is this track among the loved ones? Names compare case-insensitively. */
import type { Favourite } from "../../api/index.ts";

const key = (artist: string, track: string) =>
  `${artist.toLowerCase()}\u0000${track.toLowerCase()}`;

export function lovedSet(loved: Pick<Favourite, "artist" | "track">[]): Set<string> {
  return new Set(loved.map((f) => key(f.artist, f.track)));
}

export const isLoved = (set: Set<string>, t: { artist: string; track: string }) =>
  set.has(key(t.artist, t.track));
