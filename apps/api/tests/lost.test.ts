/**
 * Artists lost sight of: the first and last tracks of an artist, the section's next artist, and what hiding one
 * changes everywhere, through the real API and SQL.
 */
import { beforeEach, describe, expect, test } from "vite-plus/test";
import { LOST_AFTER_YEARS, LOST_MIN_LISTENS } from "@scrobbler/core";
import { openApiDocument } from "../src/protocols/native/openapi.ts";
import { testApi, type TestApi } from "./helpers.ts";

const at = (iso: string) => Date.parse(iso) / 1000;
const NOW = at("2026-11-20T12:00:00Z");

let api: TestApi;
let token: string;
const send = (method: string, body?: unknown, key = token): RequestInit => ({
  method,
  headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const get = async (path: string) => (await api.json(`/v1${path}`, send("GET"))).body;
const next = async () => (await get("/users/alice/lost-artists")).next?.artist ?? null;

const plays = (artist: string, from: string, count: number, track = "Song") =>
  Array.from({ length: count }, (_, i) => ({
    listenedAt: at(from) + i * 600,
    artist,
    track: `${track} ${i + 1}`,
    album: `${artist} LP`,
    durationMs: 200_000,
  }));

beforeEach(async () => {
  api = testApi({}, NOW);
  token = await api.signUp("alice");
  const listens = [
    // Lost: ten listens alone and two with a guest, the last one being a joint credit.
    ...plays("Zorblax", "2020-01-01T10:00:00Z", 10),
    ...plays("Moby & Zorblax", "2021-05-01T10:00:00Z", 2, "Duo"),
    // Lost, played less; its last listen is just over the limit.
    ...plays("Dido", "2024-11-19T08:00:00Z", 8),
    // Not lost: too few listens, or played within two years (even only as a guest).
    ...plays("Rarely", "2019-01-01T10:00:00Z", LOST_MIN_LISTENS - 1),
    ...plays("Guest", "2019-02-01T10:00:00Z", 9),
    ...plays("Moby & Guest", "2026-11-01T10:00:00Z", 1, "Now"),
    ...plays("Moby", "2026-11-19T10:00:00Z", 6),
  ];
  const res = await api.json("/v1/listens", send("POST", { listens }));
  expect(res.body.inserted).toBe(listens.length);
});

test("an artist's page names the first and last tracks of its range, joint credits included", async () => {
  expect(await get("/users/alice/artists/Zorblax")).toMatchObject({
    firstListenedAt: at("2020-01-01T10:00:00Z"),
    firstTrack: "Song 1",
    lastListenedAt: at("2021-05-01T10:10:00Z"),
    lastTrack: "Duo 2",
  });
  expect(await get("/users/alice/artists/Moby?range=this_month")).toMatchObject({
    firstTrack: "Now 1",
    lastTrack: "Song 6",
  });
});

describe("one artist at a time", () => {
  test("the most played first, with the first and last tracks heard", async () => {
    const lost = await get("/users/alice/lost-artists");
    expect(lost.artists.map((a: { artist: string }) => a.artist)).toEqual(["Zorblax", "Dido"]);
    expect(lost.artists[0]).toEqual(lost.next);
    expect(lost).toMatchObject({
      years: LOST_AFTER_YEARS,
      minListens: LOST_MIN_LISTENS,
      remaining: 2,
      next: {
        artist: "Zorblax",
        listenCount: 12,
        firstListenedAt: at("2020-01-01T10:00:00Z"),
        firstTrack: "Song 1",
        lastListenedAt: at("2021-05-01T10:10:00Z"),
        lastTrack: "Duo 2",
      },
    });
  });

  test("a kept artist never comes back here, and stays everywhere else", async () => {
    expect(
      (await api.json("/v1/me/artist-choices", send("PUT", { artist: "Zorblax", choice: "keep" })))
        .status,
    ).toBe(204);
    expect(await next()).toBe("Dido");
    expect((await get("/users/alice/artists/Zorblax")).listenCount).toBe(12);
    await api.json("/v1/me/artist-choices", send("PUT", { artist: "Dido", choice: "keep" }));
    expect(await get("/users/alice/lost-artists")).toMatchObject({
      remaining: 0,
      next: null,
      artists: [],
    });
    await api.json("/v1/me/artist-choices?artist=Dido", send("DELETE"));
    expect(await next()).toBe("Dido");
  });

  test("hiding goes on to the next one too", async () => {
    await api.json("/v1/me/artist-choices", send("PUT", { artist: "Zorblax", choice: "hide" }));
    expect(await get("/users/alice/lost-artists")).toMatchObject({
      remaining: 1,
      next: { artist: "Dido" },
    });
  });

  test("only the user reads the list, on a public profile too", async () => {
    const path = "/v1/users/alice/lost-artists";
    const bob = await api.signUp("bob");
    expect((await api.json("/v1/users/alice")).status).toBe(200);
    for (const res of [await api.json(path), await api.json(path, send("GET", undefined, bob))]) {
      expect(res.status).toBe(404);
      expect(JSON.stringify(res.body)).not.toContain("Zorblax");
    }
    expect((await api.json(path, send("GET"))).body).toMatchObject({ remaining: 2 });
  });

  test("only the signed-in user decides; wrong input is refused", async () => {
    for (const method of ["PUT", "DELETE"])
      expect((await api.json("/v1/me/artist-choices?artist=Zorblax", { method })).status).toBe(401);
    for (const body of [
      {},
      { artist: "Air" },
      { artist: "", choice: "keep" },
      { artist: "Air", choice: "toString" },
    ])
      expect((await api.json("/v1/me/artist-choices", send("PUT", body))).status).toBe(400);
    expect((await api.json("/v1/me/artist-choices", send("DELETE"))).status).toBe(400);
  });
});

describe("a hidden artist", () => {
  const hide = () =>
    api.json("/v1/me/artist-choices", send("PUT", { artist: "Zorblax", choice: "hide" }));

  /** Every documented read of the user's data, over all time, plus the ListenBrainz ones. */
  const reads = () => [
    ...Object.entries(openApiDocument.paths)
      .filter(([path, ops]) => "get" in ops && path.startsWith("/users/{userName}"))
      .flatMap(([path]) =>
        path.includes("{entity}")
          ? ["artists", "recordings", "releases"].map((e) => path.replace("{entity}", e))
          : path.includes("{list}")
            ? ["artists", "recordings", "releases", "new-artists", "new-recordings"].map((l) =>
                path.replace("{list}", l),
              )
            : [path],
      )
      .map((path) =>
        path
          .replace("{userName}", "alice")
          .replace("{artistName}", "Moby")
          .replace("{albumName}", "Moby LP")
          .replace("{trackName}", "Duo 1"),
      )
      .flatMap((path) =>
        ["2020", "2021"].map(
          (year) =>
            `/v1${path}?range=${/trends|compare/.test(path) ? "year" : "all_time"}&year=${year}&date=${year}-05-01&limit=50&minTracks=2&months=1&minListens=1&q=zo&entity=artists`,
        ),
      ),
    "/1/user/alice/listens?count=1000",
    "/1/user/alice/playing-now",
    "/1/stats/user/alice/artists?range=all_time&count=100",
    "/1/stats/user/alice/recordings?range=all_time&count=100",
    "/1/stats/user/alice/releases?range=all_time&count=100",
  ];
  const naming = async (strict = false) => {
    const found: string[] = [];
    for (const path of reads()) {
      const res = await api.request(path, send("GET"));
      if (strict) expect(res.status, path).toBe(200);
      if ((await res.text()).includes("Zorblax")) found.push(path.split("?")[0]!);
    }
    return new Set(found);
  };

  beforeEach(async () => {
    // Last year too, for what compares it with the year before.
    const recent = plays("Moby & Zorblax", "2025-06-01T10:00:00Z", 3, "Late");
    await api.json("/v1/listens", send("POST", { listens: recent }));
    const track = { artist: "Zorblax", track: "Song 1" };
    await api.json("/v1/me/loved", send("PUT", track));
    await api.json("/v1/me/obsession", send("PUT", track));
    // A credit no listen has: only the split tells it names the artist.
    await api.json("/v1/now-playing", send("PUT", { artist: "New One & Zorblax", track: "Live" }));
  });

  test("leaves every read at once, joint credits included, and comes back when undone", async () => {
    const before = await naming(true);
    // The check means something: these reads did name the artist.
    for (const path of [
      "listens",
      "loved",
      "obsession",
      "obsessions",
      "now-playing",
      "search",
      "stats/trends",
    ])
      expect(before).toContain(`/v1/users/alice/${path}`);
    expect(before.size).toBeGreaterThan(20);

    expect((await hide()).status).toBe(204);
    expect(await naming()).toEqual(new Set());
    expect((await api.json("/v1/users/alice/artists/Zorblax", send("GET"))).status).toBe(404);
    expect(await next()).toBe("Dido");

    await api.json("/v1/me/artist-choices?artist=Zorblax", send("DELETE"));
    expect(await naming()).toEqual(before);
  });

  test("no listen is deleted: totals and the user's own export still have them", async () => {
    const total = (await get("/users/alice")).listenCount;
    const time = (await get("/users/alice/stats/summary")).listeningTime.totalMs;
    await hide();
    expect((await get("/users/alice")).listenCount).toBe(total);
    const summary = await get("/users/alice/stats/summary");
    expect([summary.listenCount, summary.listeningTime.totalMs]).toEqual([total, time]);
    expect((await get("/users/alice/listens?limit=1000")).count).toBe(total - 15);
    expect((await get("/users/alice/listens?limit=1000&includeHidden=true")).count).toBe(total);
  });

  test("nobody else can ask for the hidden listens, nor sees another user's artists hidden", async () => {
    await hide();
    const bob = await api.signUp("bob");
    const path = "/v1/users/alice/listens?includeHidden=true";
    expect((await api.json(path)).status).toBe(403);
    expect((await api.json(path, send("GET", undefined, bob))).status).toBe(403);
    await api.json(
      "/v1/listens",
      send("POST", { listens: plays("Zorblax", "2026-01-01T10:00:00Z", 1) }, bob),
    );
    expect((await api.json("/v1/users/bob/artists/Zorblax")).body.listenCount).toBe(1);
  });
});
