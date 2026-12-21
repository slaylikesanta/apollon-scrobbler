import { describe, expect, test } from "vite-plus/test";
import { withDeadline } from "./timeout.ts";

describe("request deadline", () => {
  test("a request that never answers is cut at the deadline", async () => {
    const started = Date.now();
    await expect(withDeadline(() => new Promise(() => {}), undefined, 20)).rejects.toMatchObject({
      name: "TimeoutError",
    });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("the work gets a signal that aborts at the deadline", async () => {
    let seen: AbortSignal | undefined;
    await withDeadline((s) => ((seen = s), new Promise(() => {})), undefined, 10).catch(
      () => undefined,
    );
    expect(seen?.aborted).toBe(true);
  });

  test("the caller can still abort first", async () => {
    const caller = new AbortController();
    const p = withDeadline(() => new Promise(() => {}), caller.signal, 60_000);
    caller.abort(new Error("left the page"));
    await expect(p).rejects.toThrow("left the page");
  });

  test("an answer before the deadline comes through", async () => {
    expect(await withDeadline(async () => 42, undefined, 1000)).toBe(42);
  });
});
