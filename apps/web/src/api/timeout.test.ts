import { describe, expect, test } from "vite-plus/test";
import { aborted, withTimeout } from "./timeout.ts";

describe("request timeout", () => {
  test("a request that never answers is cut at the timeout", async () => {
    const never = new Promise<Response>(() => {});
    const started = Date.now();
    await expect(Promise.race([never, aborted(withTimeout(undefined, 20))])).rejects.toMatchObject({
      name: "TimeoutError",
    });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("the caller can still abort first", async () => {
    const caller = new AbortController();
    const signal = withTimeout(caller.signal, 60_000);
    caller.abort(new Error("left the page"));
    await expect(aborted(signal)).rejects.toThrow("left the page");
  });
});
