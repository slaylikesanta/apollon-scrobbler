import { expect, test } from "vite-plus/test";
import { safeRedirect } from "./redirect.ts";

test("only same-site paths are followed", () => {
  expect(safeRedirect("/explorer?periode=all_time")).toBe("/explorer?periode=all_time");
  expect(safeRedirect("//evil.example")).toBeNull();
  expect(safeRedirect("https://evil.example")).toBeNull();
  expect(safeRedirect(undefined)).toBeNull();
});
