/**
 * Better Auth refuses a browser sign-in whose Origin is not the API's public origin (BASE_URL) or a
 * trusted one: in local dev the web front on :3001 relays /api/auth to the API on :8787, so the API's
 * BASE_URL must be the web front's origin (as in production, where the binding keeps the web URL).
 * Better Auth skips its Origin check under a test runner, so the refusal itself (403 "Invalid origin")
 * is not reproduced here; this checks the sign-in round trip behind a front with that BASE_URL.
 */
import { beforeEach, describe, expect, test } from "vite-plus/test";
import { testApi, type TestApi } from "./helpers.ts";

const signIn = (api: TestApi, origin: string, password: string) =>
  api.request("/api/auth/sign-in/email", {
    method: "POST",
    // A browser on the site always sends its cookies (language, time zone): that is what Better Auth checks.
    headers: { "content-type": "application/json", origin, cookie: "utc_offset=60" },
    body: JSON.stringify({ email: "alice@example.test", password }),
  });

describe("sign-in origin", () => {
  let api: TestApi;
  beforeEach(async () => {
    api = testApi({ BASE_URL: "http://localhost:3001", TRUSTED_ORIGINS: "" });
    await api.signUp("Alice");
  });

  test("from the public origin: a wrong password is a 401, the right one a session cookie", async () => {
    expect((await signIn(api, "http://localhost:3001", "not the password")).status).toBe(401);
    const ok = await signIn(api, "http://localhost:3001", "correct horse battery");
    expect(ok.status).toBe(200);
    expect(ok.headers.get("set-cookie")).toMatch(/session_token=/);
  });
});
