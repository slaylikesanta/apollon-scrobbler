import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";
import { csrf } from "./csrf.ts";
import { isApiPath } from "./proxy.ts";

/** Kit is not loaded under test: this guards the setting that lets OAuth token requests reach the relay. */
test("form POSTs without an Origin reach the relay (OAuth token refresh of MCP clients)", () => {
  expect(isApiPath("/api/auth/oauth2/token")).toBe(true);
  expect(csrf.trustedOrigins).toContain("*");
  expect(readFileSync("vite.config.ts", "utf8")).toMatch(/sveltekit\(\{[^}]*\bcsrf\b/);
});
