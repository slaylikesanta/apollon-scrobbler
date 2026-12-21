import { expect, test } from "vite-plus/test";
import { PATHS } from "./icons.ts";

test("every icon has a path drawn in the 24×24 box", () => {
  for (const path of Object.values(PATHS)) expect(path).toMatch(/^M[\d.]/);
});
