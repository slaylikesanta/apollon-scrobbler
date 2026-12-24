import { expect, test } from "vite-plus/test";
import { testApi } from "./helpers.ts";

const NOW = Date.parse("2026-11-20T12:00:00Z") / 1000;
const at = (date: string) => Date.parse(date) / 1000;

test("sources: platforms and clients of the range, and the platforms year by year", async () => {
  const api = testApi({}, NOW);
  const token = await api.signUp("alice");
  const listen = (date: string, track: string, extra?: Record<string, unknown>) => ({
    listenedAt: at(date),
    artist: "Air",
    track,
    extra,
  });
  const spotify = {
    music_service: "spotify.com",
    submission_client: "Spotify Extended Streaming History import",
  };
  const res = await api.json("/v1/listens", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({
      listens: [
        listen("2019-05-01T10:00:00Z", "A", spotify),
        listen("2019-05-02T10:00:00Z", "B", spotify),
        { ...listen("2019-05-03T10:00:00Z", "F", spotify), artist: "Moby & Air" },
        // The same platform under its domain and under its name.
        listen("2019-12-31T23:30:00Z", "C", {
          music_service: "music.youtube.com",
          submission_client: "YouTube Music Takeout import",
        }),
        listen("2026-11-19T10:00:00Z", "D", {
          music_service_name: "YouTube Music",
          submission_client: "Web Scrobbler",
        }),
        listen("2026-11-20T10:00:00Z", "E"),
      ],
    }),
  });
  expect(res.body.inserted).toBe(6);

  const all = (await api.json("/v1/users/alice/stats/sources")).body;
  expect(all.total).toBe(6);
  expect(all.platforms).toEqual([
    {
      platform: "Spotify",
      listenCount: 3,
      // A joint credit counts for each of its artists.
      artists: [
        { artist: "Air", listenCount: 3 },
        { artist: "Moby", listenCount: 1 },
      ],
    },
    // One platform under its domain and under its name: its artists are counted together.
    { platform: "YouTube Music", listenCount: 2, artists: [{ artist: "Air", listenCount: 2 }] },
    { platform: null, listenCount: 1, artists: [{ artist: "Air", listenCount: 1 }] },
  ]);
  expect(all.clients).toEqual([
    { client: "import", listenCount: 4 },
    { client: "Web Scrobbler", listenCount: 1 },
    { client: null, listenCount: 1 },
  ]);
  expect(all.years).toEqual([
    {
      year: 2019,
      listenCount: 4,
      platforms: [
        { platform: "Spotify", listenCount: 3 },
        { platform: "YouTube Music", listenCount: 1 },
      ],
    },
    {
      year: 2026,
      listenCount: 2,
      platforms: [
        { platform: "YouTube Music", listenCount: 1 },
        { platform: null, listenCount: 1 },
      ],
    },
  ]);

  // In Paris the listen of Dec 31, 23:30 UTC belongs to 2020.
  const paris = (await api.json("/v1/users/alice/stats/sources?utcOffset=60")).body;
  expect(paris.years.map((y: { year: number }) => y.year)).toEqual([2019, 2020, 2026]);

  const week = (await api.json("/v1/users/alice/stats/sources?range=this_week")).body;
  expect(week.total).toBe(2);
  expect(week.platforms[0]).toMatchObject({ platform: "YouTube Music", listenCount: 1 });

  // A hidden artist leaves the platforms' artists, not their totals.
  await api.request("/v1/me/artist-choices", {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ artist: "Moby", choice: "hide" }),
  });
  const hidden = (await api.json("/v1/users/alice/stats/sources")).body;
  expect(hidden.platforms[0]).toEqual({
    platform: "Spotify",
    listenCount: 3,
    artists: [{ artist: "Air", listenCount: 2 }],
  });
});
