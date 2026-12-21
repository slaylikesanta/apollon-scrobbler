import { beforeEach, expect, test, vi } from "vite-plus/test";
import { forgetOwner, instanceOwner } from "./owner.ts";

beforeEach(() => forgetOwner());

test("the owner is read once, then kept", async () => {
  const read = vi.fn(async () => ({ owner: "dereje" }));
  expect(await instanceOwner(read)).toBe("dereje");
  expect(await instanceOwner(read)).toBe("dereje");
  expect(read).toHaveBeenCalledOnce();
});

test("an empty instance is asked again, so the first account shows at once", async () => {
  const answers = [null, "dereje"];
  const read = vi.fn(async () => ({ owner: answers.shift() ?? null }));
  expect(await instanceOwner(read)).toBeNull();
  expect(await instanceOwner(read)).toBe("dereje");
  expect(await instanceOwner(read)).toBe("dereje");
  expect(read).toHaveBeenCalledTimes(2);
});
