import { expect, test } from "vite-plus/test";
import { rankWidth } from "./items.ts";

test("ranks get wider with the list, never narrower than two digits", () => {
  expect(rankWidth(5)).toBe(rankWidth(99));
  expect(rankWidth(100)).toBeGreaterThan(rankWidth(99));
  expect(rankWidth(13_765)).toBeGreaterThan(rankWidth(1_000));
});
