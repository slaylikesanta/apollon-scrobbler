import { describe, expect, it } from "vite-plus/test";
import type { Listen } from "../../api/index.ts";
import { IMPORT_BATCH as BATCH } from "../import/lastfm.ts";
import { collectListens, exportFileName, sendInBatches } from "./transfer.ts";

const listen = (at: number) => ({ id: `l${at}`, listenedAt: at }) as unknown as Listen;

describe("collectListens", () => {
  it("walks the history with the before cursor until the oldest listen", async () => {
    const times = Array.from({ length: 2500 }, (_, i) => 3000 - i);
    const asked: (number | undefined)[] = [];
    const list = async (q: { before?: number; limit: number }) => {
      asked.push(q.before);
      const page = times.filter((t) => q.before === undefined || t < q.before).slice(0, q.limit);
      return { listens: page.map(listen), oldestListenedAt: 501 };
    };
    const progress: number[] = [];
    const all = await collectListens(list, (n) => progress.push(n));
    expect(all).toHaveLength(2500);
    expect(asked).toEqual([undefined, 2001, 1001]);
    expect(progress).toEqual([1000, 2000, 2500]);
  });

  it("stops on an empty history", async () => {
    const all = await collectListens(async () => ({ listens: [], oldestListenedAt: null }));
    expect(all).toEqual([]);
  });
});

describe("sendInBatches", () => {
  it("sends batches of the API's size and counts what was new", async () => {
    const items = Array.from({ length: BATCH * 2 + 5 }, (_, i) => i);
    const sizes: number[] = [];
    const result = await sendInBatches(items, async (batch) => {
      sizes.push(batch.length);
      return { inserted: batch.length - 1 };
    });
    expect(sizes).toEqual([BATCH, BATCH, 5]);
    expect(result).toEqual({ inserted: items.length - 3, skipped: 3 });
  });
});

it("names the export file after the owner and the day", () => {
  expect(exportFileName("dereje", new Date("2026-12-21T10:00:00Z"))).toBe(
    "apollon-dereje-2026-12-21.json",
  );
});
