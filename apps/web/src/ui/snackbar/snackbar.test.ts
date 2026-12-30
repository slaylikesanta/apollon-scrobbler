import { get } from "svelte/store";
import { expect, test } from "vite-plus/test";
import { current, toast } from "./snackbar.ts";

test("the last message replaces the one before", () => {
  toast("un");
  const first = get(current);
  toast.error("deux");
  expect(get(current)).toMatchObject({ text: "deux" });
  expect(get(current)?.id).not.toBe(first?.id);
});

test("a message with an action stays longer, unless told how long", () => {
  toast("simple");
  const plain = get(current)!.duration;
  const action = { label: "Annuler", onAction: () => {} };
  toast("avec action", { action });
  expect(get(current)!.duration).toBeGreaterThan(plain);
  toast("avec durée", { action, duration: 1 });
  expect(get(current)!.duration).toBe(1);
});
