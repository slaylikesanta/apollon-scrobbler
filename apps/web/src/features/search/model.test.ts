import { expect, test } from "vite-plus/test";
import { byListens } from "./model.ts";

test("the name typed in full first, then the most listened", () => {
  const tracks = [
    { track: "Red Lights", listenCount: 1 },
    { track: "Hundred", listenCount: 40 },
    { track: "Red", listenCount: 3 },
  ];
  expect(byListens(tracks, " red ", (t) => t.track).map((t) => t.track)).toEqual([
    "Red",
    "Hundred",
    "Red Lights",
  ]);
});
