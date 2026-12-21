// @vitest-environment node
// (Workers and Node keep Origin and Cookie on a Request; the browser-like test DOM drops them.)
import { describe, expect, test, vi } from "vite-plus/test";
import { apiTarget } from "./env.ts";
import { forwardToApi, isApiPath } from "./proxy.ts";

describe("isApiPath", () => {
  test.each(["/api/auth/sign-in/email", "/v1/me", "/v1", "/1/submit-listens", "/1"])(
    "%s goes to the API",
    (path) => expect(isApiPath(path)).toBe(true),
  );
  test.each(["/", "/connexion", "/u/jules/stats", "/v10", "/1x", "/api/other"])(
    "%s is a page",
    (path) => expect(isApiPath(path)).toBe(false),
  );
});

describe("forwardToApi", () => {
  test("through the binding, the request keeps the browser's origin", async () => {
    const fetch = vi.fn(async (r: Request) => new Response(r.url));
    const res = await forwardToApi(new Request("https://apollon.example/v1/me?x=1"), {
      binding: { fetch },
    });
    expect(await res.text()).toBe("https://apollon.example/v1/me?x=1");
  });

  test("with an origin, path and query move to that origin", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      return new Response(input instanceof Request ? input.url : String(input));
    });
    const res = await forwardToApi(
      new Request("http://localhost:3000/1/user/jules/listens?count=2"),
      {
        origin: "http://localhost:8787",
      },
    );
    expect(await res.text()).toBe("http://localhost:8787/1/user/jules/listens?count=2");
    spy.mockRestore();
  });

  test("with an origin, the sign-in keeps its Origin, cookies and body, and the session cookie comes back", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const r = input as Request;
      const seen = `${r.method} ${r.headers.get("origin")} ${r.headers.get("cookie")} ${await r.text()}`;
      return new Response(seen, {
        headers: { "set-cookie": "session_token=abc; Path=/; HttpOnly" },
      });
    });
    const res = await forwardToApi(
      new Request("http://localhost:3001/api/auth/sign-in/email", {
        method: "POST",
        headers: { origin: "http://localhost:3001", cookie: "utc_offset=60" },
        body: '{"email":"a@b.c"}',
      }),
      { origin: "http://localhost:8787" },
    );
    expect(await res.text()).toBe('POST http://localhost:3001 utc_offset=60 {"email":"a@b.c"}');
    expect(res.headers.get("set-cookie")).toBe("session_token=abc; Path=/; HttpOnly");
    spy.mockRestore();
  });

  test("with an origin, a body fetch already decompressed loses its encoding headers", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response('{"code":"INVALID_EMAIL_OR_PASSWORD"}', {
          status: 401,
          headers: { "content-encoding": "gzip", "content-length": "20", "set-cookie": "a=b" },
        }),
    );
    const res = await forwardToApi(new Request("http://localhost:3001/api/auth/sign-in/email"), {
      origin: "http://localhost:8787",
    });
    expect(res.status).toBe(401);
    expect(res.headers.get("content-encoding")).toBeNull();
    expect(res.headers.get("set-cookie")).toBe("a=b");
    expect(await res.json()).toEqual({ code: "INVALID_EMAIL_OR_PASSWORD" });
    spy.mockRestore();
  });

  test("without a target, a 503 in the API's error shape", async () => {
    const res = await forwardToApi(new Request("https://apollon.example/v1/me"), {});
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ code: 503 });
  });
});

describe("apiTarget", () => {
  test("API_ORIGIN (local dev) wins over the binding", () => {
    const binding = { fetch: async () => new Response() };
    expect(apiTarget({ API: binding, API_ORIGIN: "http://localhost:8787" })).toEqual({
      origin: "http://localhost:8787",
    });
    expect(apiTarget({ API: binding })).toEqual({ binding });
  });
});
