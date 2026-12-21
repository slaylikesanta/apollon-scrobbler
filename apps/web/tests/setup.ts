import { vi } from "vite-plus/test";

// Tests read the French texts (the base locale), whatever the machine prefers.
vi.mock("../src/paraglide/runtime.js", async (load) => {
  const real = await load<typeof import("../src/paraglide/runtime.js")>();
  return { ...real, getLocale: () => "fr" as const };
});
