import { describe, expect, test } from "vite-plus/test";
import { MemoryCache, versioned } from "../src/index.ts";

function setup() {
  const cache = new MemoryCache();
  let runs = 0;
  const deferred: Promise<unknown>[] = [];
  const read = (version: number, defer = true) =>
    versioned({
      cache,
      key: "k",
      version,
      ttlSeconds: 60,
      compute: async () => `v${version}#${++runs}`,
      defer: defer ? (p) => void deferred.push(p) : undefined,
    });
  return { read, deferred, runs: () => runs };
}

describe("versioned cache", () => {
  test("computes once per version", async () => {
    const { read, runs } = setup();
    expect(await read(1)).toBe("v1#1");
    expect(await read(1)).toBe("v1#1");
    expect(runs()).toBe(1);
  });

  test("a newer version answers the stale value and refreshes once in the background", async () => {
    const { read, deferred, runs } = setup();
    await read(1);
    const [a, b] = await Promise.all([read(2), read(2)]);
    expect([a, b]).toEqual(["v1#1", "v1#1"]);
    expect(deferred).toHaveLength(1);
    await Promise.all(deferred);
    expect(await read(2)).toBe("v2#2");
    expect(runs()).toBe(2);
  });

  test("without defer, an outdated entry is recomputed before answering", async () => {
    const { read } = setup();
    await read(1, false);
    expect(await read(2, false)).toBe("v2#2");
  });

  test("a failed background refresh keeps the stale value and is retried", async () => {
    const cache = new MemoryCache();
    const deferred: Promise<unknown>[] = [];
    const defer = (p: Promise<unknown>) => void deferred.push(p);
    await versioned({ cache, key: "k", version: 1, ttlSeconds: 60, compute: async () => 1, defer });
    const failing = () => Promise.reject(new Error("db down"));
    expect(
      await versioned({ cache, key: "k", version: 2, ttlSeconds: 60, compute: failing, defer }),
    ).toBe(1);
    await Promise.all(deferred);
    expect(
      await versioned({ cache, key: "k", version: 2, ttlSeconds: 60, compute: async () => 2 }),
    ).toBe(2);
  });

  test("null results are not stored", async () => {
    const cache = new MemoryCache();
    let runs = 0;
    const read = () =>
      versioned({
        cache,
        key: "k",
        version: 1,
        ttlSeconds: 60,
        compute: async () => (runs++, null),
      });
    expect(await read()).toBeNull();
    expect(await read()).toBeNull();
    expect(runs).toBe(2);
  });
});
