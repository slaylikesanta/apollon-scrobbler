import { expect, test } from "vite-plus/test";
import { listenSource } from "./source.ts";

const of = (extra?: Record<string, unknown>) => {
  const s = listenSource(extra, "Import");
  return s && [s.platform, s.sender];
};

test("a listen names its platform and what sent it", () => {
  expect(
    of({
      music_service: "music.youtube.com",
      music_service_name: "YouTube Music",
      submission_client: "YTMusic Last.fm",
      media_player: "YouTube Music",
    }),
  ).toEqual(["YouTube Music", "iPhone"]);
  expect(of({ music_service_name: "Apple Music", submission_client: "Web Scrobbler" })).toEqual([
    "Apple Music",
    "Web",
  ]);
});

test("an import of an export is an import, on the platform its domain names", () => {
  expect(
    of({
      music_service: "spotify.com",
      submission_client: "Spotify Extended Streaming History import",
    }),
  ).toEqual(["Spotify", "Import"]);
  expect(
    of({ music_service: "youtube.com", submission_client: "YouTube Takeout 6 import 2026-12-22" }),
  ).toEqual(["YouTube", "Import"]);
});

test("an unknown domain or sender keeps its own name; a sender named like its platform is said once", () => {
  expect(of({ music_service: "www.example.fm", submission_client: "Pano Scrobbler" })).toEqual([
    "example.fm",
    "Pano Scrobbler",
  ]);
  expect(of({ music_service: "music.youtube.com", submission_client: "Reverb" })).toEqual([
    "YouTube Music",
    "Reverb",
  ]);
  expect(of({ media_player: "Reverb", submission_client: "Reverb" })).toEqual(["Reverb", null]);
});

test("a listen that says neither has no source", () => {
  expect(of({ origin_url: "https://x" })).toBeNull();
  expect(of(undefined)).toBeNull();
  expect(
    listenSource({ music_service: "last.fm", submission_client: "Last.fm CSV import" }, "Import")
      ?.detail,
  ).toBe("last.fm · Last.fm CSV import");
});
