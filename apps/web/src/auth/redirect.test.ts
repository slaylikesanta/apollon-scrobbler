import { expect, test } from "vite-plus/test";
import { safeRedirect } from "./redirect.ts";

test("only same-site paths are followed", () => {
  expect(safeRedirect("/explore?period=all_time")).toBe("/explore?period=all_time");
  expect(safeRedirect("//evil.example")).toBeNull();
  expect(safeRedirect("https://evil.example")).toBeNull();
  expect(safeRedirect(undefined)).toBeNull();
});
