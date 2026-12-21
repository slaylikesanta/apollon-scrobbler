import { expect, test } from "vite-plus/test";
import { isLoved, lovedSet } from "./loved.ts";

test("a loved track is found whatever the case", () => {
  const set = lovedSet([{ artist: "Air", track: "La Femme d'argent" }]);
  expect(isLoved(set, { artist: "air", track: "la femme d'argent" })).toBe(true);
  expect(isLoved(set, { artist: "Air", track: "Sexy Boy" })).toBe(false);
});
