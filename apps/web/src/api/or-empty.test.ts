import { describe, expect, test } from "vite-plus/test";
import { ApiError } from "@scrobbler/client";
import { orEmpty } from "./or-empty.ts";

describe("orEmpty", () => {
  test("answers the empty value on a 404", async () => {
    expect(await orEmpty(Promise.reject(new ApiError(404, "No listens")), () => null)).toBeNull();
  });
  test("lets other errors through", async () => {
    await expect(orEmpty(Promise.reject(new ApiError(500, "Boom")), () => null)).rejects.toThrow(
      "Boom",
    );
  });
});
