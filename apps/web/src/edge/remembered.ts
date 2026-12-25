/**
 * What outside catalogues answered, kept as JSON in the artwork bucket: asked once, then pages no longer depend on
 * them. A miss is kept too, for less long; a failure is not, and leaves the old answer in place.
 */
import type { ArtworkBucket } from "./covers.ts";

export const DAY_MS = 86_400_000;
const MISS_TTL = 7 * DAY_MS;

export type Sleep = (ms: number) => Promise<void>;
export const pause: Sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export interface Deps {
  bucket?: ArtworkBucket | undefined;
  fetcher?: typeof fetch;
  sleep?: Sleep;
  now?: () => number;
}

interface Stored<T> {
  at: number;
  value: T | null;
}

async function storageKey(kind: string, names: string[]): Promise<string> {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const bytes = new TextEncoder().encode(names.map(norm).join("\u0000"));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  // Change the version when a lookup gets smarter, or what is stored gets another shape.
  return `sheets/v4/${kind}/${[...digest].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** What is stored, or what `find` gives: `null` is a miss, `undefined` a failure. Never throws: a failure is null. */
export async function remembered<T>(
  kind: string,
  names: string[],
  ttl: number,
  deps: Deps,
  find: () => Promise<T | null | undefined>,
): Promise<T | null> {
  let old: Stored<T> | undefined;
  try {
    const now = (deps.now ?? Date.now)();
    const at = await storageKey(kind, names);
    const object = await deps.bucket?.get(at);
    if (object) old = JSON.parse(new TextDecoder().decode(await object.arrayBuffer())) as Stored<T>;
    if (old && now - old.at < (old.value ? ttl : MISS_TTL)) return old.value;
    const value = await find();
    if (value === undefined) return old?.value ?? null;
    await deps.bucket?.put(at, JSON.stringify({ at: now, value } satisfies Stored<T>), {
      httpMetadata: { contentType: "application/json" },
    });
    return value;
  } catch {
    return old?.value ?? null;
  }
}
