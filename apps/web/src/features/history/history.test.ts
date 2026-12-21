import { beforeEach, describe, expect, test } from "vite-plus/test";
import type { Listen } from "../../api/index.ts";
import { readOffsetFrom } from "../../lib/timezone.ts";
import { byDay } from "./model.ts";

beforeEach(() => readOffsetFrom(() => 0));

const at = (iso: string) => ({ listenedAt: Date.parse(iso) / 1000 }) as Listen;

describe("history", () => {
  test("listens are grouped by day, in order", () => {
    const groups = byDay([
      at("2026-12-21T10:00:00Z"),
      at("2026-12-21T08:00:00Z"),
      at("2026-12-20T23:00:00Z"),
    ]);
    expect(groups.map(([d, l]) => [d, l.length])).toEqual([
      ["2026-12-21", 2],
      ["2026-12-20", 1],
    ]);
  });
});

test("days follow the viewer's offset", () => {
  readOffsetFrom(() => 120);
  expect(byDay([at("2026-12-20T23:00:00Z")]).map(([d]) => d)).toEqual(["2026-12-21"]);
});
