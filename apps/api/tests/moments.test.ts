/**
 * Frozen moments of an artist's page: a copy taken by the user, which later listens never change, through the real
 * API and SQL.
 */
import { beforeEach, expect, test } from "vite-plus/test";
import { MAX_MOMENTS_PER_ARTIST, MOMENT_TOP_TRACKS } from "@scrobbler/core";
import { testApi, type TestApi } from "./helpers.ts";

const at = (iso: string) => Date.parse(iso) / 1000;
const NOW = at("2026-12-24T12:00:00Z");
const PHOTO = "/covers?artist=Air&size=big&v=7&kind=artist";

let api: TestApi;
let token: string;
const send = (method: string, body?: unknown, key = token): RequestInit => ({
  method,
  headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const submit = (listens: unknown[], key = token) =>
  api.json("/v1/listens", send("POST", { listens }, key));
const freeze = (body: unknown, key = token) =>
  api.json("/v1/me/artist-moments", send("POST", body, key));
const moments = async (artist = "Air") =>
  (await api.json(`/v1/users/alice/artists/${encodeURIComponent(artist)}/moments`)).body;

beforeEach(async () => {
  api = testApi({}, NOW);
  token = await api.signUp("alice");
  await submit([
    {
      listenedAt: at("2024-01-01T10:00:00Z"),
      artist: "Air",
      track: "Sexy Boy",
      album: "Moon Safari",
    },
    {
      listenedAt: at("2024-01-02T10:00:00Z"),
      artist: "Air",
      track: "Sexy Boy",
      album: "Moon Safari",
    },
    {
      listenedAt: at("2025-06-01T10:00:00Z"),
      artist: "Air",
      track: "Venus",
      album: "10 000 Hz Legend",
    },
    { listenedAt: at("2025-07-01T10:00:00Z"), artist: "Air & Beck", track: "Vagabond" },
    { listenedAt: at("2025-08-01T10:00:00Z"), artist: "Moby", track: "Porcelain" },
  ]);
});

test("freezing copies the page over all time: figures, first and last listens, top tracks, photo", async () => {
  const res = await freeze({ artist: "Air", photo: PHOTO });
  expect(res.status).toBe(201);
  expect(res.body).toEqual({
    id: expect.any(Number),
    artist: "Air",
    capturedAt: NOW,
    photo: PHOTO,
    listenCount: 4,
    trackCount: 3,
    firstListenedAt: at("2024-01-01T10:00:00Z"),
    firstTrack: "Sexy Boy",
    lastListenedAt: at("2025-07-01T10:00:00Z"),
    lastTrack: "Vagabond",
    topTracks: expect.any(Array),
  });
  expect(res.body.topTracks[0]).toEqual({
    artist: "Air",
    track: "Sexy Boy",
    album: "Moon Safari",
    listenCount: 2,
  });
  expect(res.body.topTracks).toHaveLength(3);
  expect(await moments()).toEqual({ userName: "alice", artist: "Air", moments: [res.body] });
  expect((await moments("Moby")).moments).toEqual([]);
});

test("new listens change the artist's page, not the moment", async () => {
  const { body: frozen } = await freeze({ artist: "Air" });
  await submit([
    { listenedAt: NOW - 60, artist: "Air", track: "Kelly Watch the Stars", album: "Moon Safari" },
    { listenedAt: NOW - 30, artist: "Air", track: "Venus", album: "10 000 Hz Legend" },
    { listenedAt: at("2020-01-01T10:00:00Z"), artist: "Air", track: "Early" },
  ]);
  const page = (await api.json("/v1/users/alice/artists/Air")).body;
  expect([page.listenCount, page.trackCount, page.firstTrack]).toEqual([7, 5, "Early"]);
  expect((await moments()).moments).toEqual([frozen]);
  expect(frozen).toMatchObject({
    listenCount: 4,
    trackCount: 3,
    firstTrack: "Sexy Boy",
    photo: null,
  });

  // A second moment is a new copy; the newest comes first.
  const { body: later } = await freeze({ artist: "Air" });
  expect(later.listenCount).toBe(7);
  expect((await moments()).moments.map((m: { id: number }) => m.id)).toEqual([later.id, frozen.id]);
});

test("a moment keeps the ten most played tracks", async () => {
  await submit(
    Array.from({ length: MOMENT_TOP_TRACKS + 5 }, (_, i) => ({
      listenedAt: at("2023-01-01T10:00:00Z") + i * 600,
      artist: "Moby",
      track: `Song ${i}`,
    })),
  );
  const { body } = await freeze({ artist: "Moby" });
  expect(body.trackCount).toBe(MOMENT_TOP_TRACKS + 6);
  expect(body.topTracks).toHaveLength(MOMENT_TOP_TRACKS);
});

test("only the signed-in user freezes, their own listens; wrong input is refused", async () => {
  expect((await api.json("/v1/me/artist-moments", { method: "POST" })).status).toBe(401);
  for (const body of [
    {},
    { artist: "" },
    { artist: 3 },
    { artist: "Air", photo: "https://elsewhere.example/a.jpg" },
    { artist: "Air", photo: 3 },
  ])
    expect((await freeze(body)).status, JSON.stringify(body)).toBe(400);
  expect((await freeze({ artist: "Nobody" })).status).toBe(404);
  const bob = await api.signUp("bob");
  expect((await freeze({ artist: "Air" }, bob)).status).toBe(404);
  expect((await moments()).moments).toEqual([]);
});

test("anyone reads the moments, unless the profile is private", async () => {
  await freeze({ artist: "Air" });
  const path = "/v1/users/alice/artists/Air/moments";
  expect((await api.json(path)).body.moments).toHaveLength(1);
  await api.json("/v1/me", send("PATCH", { private: true }));
  expect((await api.json(path)).status).toBe(404);
  expect((await api.json(path, send("GET"))).status).toBe(200);
});

test("hidden artists leave the moments too, and come back when undone", async () => {
  await freeze({ artist: "Air" });
  await freeze({ artist: "Beck" });
  const hide = (artist: string) =>
    api.json("/v1/me/artist-choices", send("PUT", { artist, choice: "hide" }));
  await hide("Beck");
  expect((await moments("Beck")).moments).toEqual([]);
  const [air] = (await moments()).moments;
  // The figures stay as copied; only the track crediting the hidden artist is left out.
  expect(air.listenCount).toBe(4);
  expect(JSON.stringify(air)).not.toContain("Beck");
  await api.json("/v1/me/artist-choices?artist=Beck", send("DELETE"));
  expect((await moments("Beck")).moments).toHaveLength(1);
  expect(JSON.stringify((await moments()).moments)).toContain("Beck");
});

test("an artist has a bounded number of moments", async () => {
  for (let i = 0; i < MAX_MOMENTS_PER_ARTIST; i++)
    await api.db
      .prepare(
        `INSERT INTO artist_moments (user_id, artist, captured_at, listen_count, track_count, top_tracks)
         SELECT id, 'Air', ?1, 1, 1, '[]' FROM users WHERE name = 'alice'`,
      )
      .bind(NOW - i)
      .run();
  expect((await freeze({ artist: "Air" })).status).toBe(400);
  expect((await moments()).moments).toHaveLength(MAX_MOMENTS_PER_ARTIST);
});
