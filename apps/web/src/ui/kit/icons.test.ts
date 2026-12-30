import { expect, test } from "vite-plus/test";
import { PATHS } from "./icons.ts";

test("every icon has a path ", () => {
  for (const path of Object.values(PATHS)) expect(path).toMatch(/^[Mm]-?[\d.]/);
});
