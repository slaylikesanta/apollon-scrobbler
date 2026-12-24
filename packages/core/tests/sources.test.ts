import { expect, test } from "vite-plus/test";
import { clientName, platformName } from "../src/sources/names.ts";

test("a platform is one under its domain and under its name", () => {
  expect(platformName("music.youtube.com", null, null)).toBe("YouTube Music");
  expect(platformName(null, "YouTube Music", null)).toBe("YouTube Music");
  expect(platformName("www.spotify.com", undefined, "Spotify")).toBe("Spotify");
  expect(platformName("example.fm", null, null)).toBe("example.fm");
  expect(platformName(null, " ", "Reverb")).toBe("Reverb");
  expect(platformName(null, null, null)).toBeNull();
});

test("every import of an export is the same client", () => {
  expect(clientName("Spotify Extended Streaming History import")).toBe("import");
  expect(clientName("YouTube Takeout 6 import 2026-12-22")).toBe("import");
  expect(clientName("Web Scrobbler")).toBe("Web Scrobbler");
  expect(clientName(42)).toBeNull();
});
