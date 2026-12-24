import type { NewListen } from "@scrobbler/types";
import type { SqliteD1 } from "@scrobbler/testing";
import { beforeEach, describe, expect, test } from "vite-plus/test";
import { createD1Repositories } from "../src/index.ts";
import { chunkBySize } from "../src/repositories/listens.ts";
import { createMigratedD1, insertAuthUser } from "../src/testing.ts";

const T0 = 1_700_000_000;
const MBID = "8f3471b5-7e6a-48da-86a9-c1c07a0f47ae";

function listen(i: number, over: Partial<NewListen> = {}): NewListen {
  return {
    listenedAt: T0 + i,
    recordingMsid: `msid-${i}`,
    artistName: `Artist ${i % 3}`,
    trackName: `Track ${i}`,
    releaseName: i % 2 ? `Album ${i % 3}` : null,
    recordingMbid: null,
    releaseMbid: null,
    artistMbids: [],
    additionalInfo: {},
    ...over,
  };
}

let db: SqliteD1;
let repos: ReturnType<typeof createD1Repositories>;
let userId: number;

beforeEach(async () => {
  db = createMigratedD1();
  repos = createD1Repositories(db);
  for (const id of ["a1", "a2", "a3"]) insertAuthUser(db, id);
  userId = (await repos.users.create("a1", "Alice", T0))!.id;
  db.roundTrips = 0;
});

describe("users", () => {
  test("names and accounts are unique; names are looked up case-insensitively", async () => {
    expect(await repos.users.create("a2", "alice", T0)).toBeNull();
    expect(await repos.users.create("a1", "other", T0)).toBeNull();
    expect(await repos.users.findByName("ALICE")).toMatchObject({
      id: userId,
      name: "Alice",
      listenCount: 0,
    });
    expect(await repos.users.findByAuthId("a1")).toMatchObject({ id: userId });
    expect(await repos.users.findByName("bob")).toBeNull();
  });

  test("deleting the Better Auth account deletes the profile and its listens", async () => {
    await repos.listens.insertMany(userId, [listen(1)], T0);
    db.raw.exec(`DELETE FROM "user" WHERE id = 'a1'`);
    expect(await repos.users.findByName("alice")).toBeNull();
    expect(db.raw.prepare("SELECT count(*) AS n FROM listens").get()).toEqual({ n: 0 });
  });
});

describe("listens", () => {
  test("insertMany stores everything in one round trip, ignores duplicates and keeps the count", async () => {
    const rows = Array.from({ length: 1000 }, (_, i) => listen(i));
    expect(await repos.listens.insertMany(userId, rows, T0 + 5000)).toBe(1000);
    expect(db.roundTrips).toBe(1);
    expect(await repos.listens.insertMany(userId, rows.slice(0, 10), T0 + 6000)).toBe(0);
    expect((await repos.users.findByName("alice"))?.listenCount).toBe(1000);
  });

  test("round-trips JSON columns and nulls", async () => {
    await repos.listens.insertMany(
      userId,
      [
        listen(1, {
          artistMbids: [MBID],
          recordingMbid: MBID,
          additionalInfo: { tags: ["a"], n: 1 },
        }),
      ],
      T0,
    );
    const page = await repos.listens.page({ userId, limit: 10 });
    expect(page.listens[0]).toMatchObject({
      artistMbids: [MBID],
      recordingMbid: MBID,
      additionalInfo: { tags: ["a"], n: 1 },
      releaseName: "Album 1",
      insertedAt: T0,
    });
    await repos.listens.insertMany(userId, [listen(2)], T0);
    expect(
      (await repos.listens.page({ userId, maxTs: T0 + 2, limit: 1 })).listens[0]?.releaseName,
    ).toBe("Album 1");
  });

  test("page: newest first, max_ts / min_ts exclusive, bounds, one round trip", async () => {
    await repos.listens.insertMany(
      userId,
      Array.from({ length: 10 }, (_, i) => listen(i)),
      T0,
    );
    db.roundTrips = 0;
    const latest = await repos.listens.page({ userId, limit: 3 });
    expect(db.roundTrips).toBe(1);
    expect(latest.listens.map((l) => l.listenedAt - T0)).toEqual([9, 8, 7]);
    expect([latest.oldestListenTs, latest.latestListenTs]).toEqual([T0, T0 + 9]);

    expect(
      (await repos.listens.page({ userId, maxTs: T0 + 5, limit: 2 })).listens.map(
        (l) => l.listenedAt - T0,
      ),
    ).toEqual([4, 3]);
    expect(
      (await repos.listens.page({ userId, minTs: T0 + 5, limit: 2 })).listens.map(
        (l) => l.listenedAt - T0,
      ),
    ).toEqual([7, 6]);
    expect(
      (await repos.listens.page({ userId, minTs: T0 + 2, maxTs: T0 + 6, limit: 10 })).listens.map(
        (l) => l.listenedAt - T0,
      ),
    ).toEqual([5, 4, 3]);

    const other = (await repos.users.create("a2", "bob", T0))!.id;
    expect(await repos.listens.page({ userId: other, limit: 5 })).toEqual({
      listens: [],
      oldestListenTs: null,
      latestListenTs: null,
    });
  });

  test("delete removes the listen and decrements the count", async () => {
    await repos.listens.insertMany(userId, [listen(1), listen(2)], T0);
    expect(await repos.listens.delete(userId, T0 + 1, "wrong")).toBe(false);
    expect(await repos.listens.delete(userId, T0 + 1, "msid-1")).toBe(true);
    expect((await repos.users.findByName("alice"))?.listenCount).toBe(1);
  });

  test("chunkBySize splits large payloads", () => {
    const tuples = Array.from({ length: 10 }, (_, i) => [i, "x".repeat(100)]);
    const chunks = chunkBySize(tuples, 300);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.flatMap((c) => JSON.parse(c) as unknown[])).toEqual(tuples);
  });

  test("insertMany splits into several statements when the JSON is big", async () => {
    const big = Array.from({ length: 200 }, (_, i) =>
      listen(i, { additionalInfo: { blob: "y".repeat(9000) } }),
    );
    expect(await repos.listens.insertMany(userId, big, T0)).toBe(200);
    expect(db.statements).toBeGreaterThan(2);
    expect((await repos.users.findByName("alice"))?.listenCount).toBe(200);
  });
});

describe("playing now and imports", () => {
  test("playing now upserts and expires", async () => {
    await repos.playingNow.set({
      userId,
      trackMetadata: { artist_name: "A", track_name: "1" },
      expiresAt: T0 + 10,
    });
    await repos.playingNow.set({
      userId,
      trackMetadata: { artist_name: "A", track_name: "2" },
      expiresAt: T0 + 10,
    });
    expect((await repos.playingNow.get(userId, T0))?.trackMetadata.track_name).toBe("2");
    expect(await repos.playingNow.get(userId, T0 + 10)).toBeNull();
  });

  test("latest import per service", async () => {
    expect(await repos.imports.getLatest(userId, "lastfm")).toBe(0);
    await repos.imports.setLatest(userId, "lastfm", 5);
    await repos.imports.setLatest(userId, "lastfm", 7);
    expect(await repos.imports.getLatest(userId, "lastfm")).toBe(7);
  });
});

describe("stats", () => {
  beforeEach(async () => {
    // Artist 0: listens 0,3,6,9 ; Artist 1: 1,4,7 ; Artist 2: 2,5,8
    await repos.listens.insertMany(
      userId,
      Array.from({ length: 10 }, (_, i) => listen(i, { artistMbids: i % 3 === 0 ? [MBID] : [] })),
      T0,
    );
  });

  const window = { fromTs: T0, toTs: T0 + 100 };

  test("top artists with totals and pagination", async () => {
    const top = await repos.stats.top({ userId, entity: "artists", window, limit: 2, offset: 0 });
    expect(top.total).toBe(3);
    expect(top.rows.map((r) => [r.artistName, r.listenCount])).toEqual([
      ["Artist 0", 4],
      ["Artist 1", 3],
    ]);
    expect(top.rows[0]?.artistMbids).toEqual([MBID]);
    const next = await repos.stats.top({ userId, entity: "artists", window, limit: 2, offset: 2 });
    expect(next.rows.map((r) => r.artistName)).toEqual(["Artist 2"]);
  });

  test("window bounds are inclusive", async () => {
    const top = await repos.stats.top({
      userId,
      entity: "artists",
      window: { fromTs: T0 + 3, toTs: T0 + 4 },
      limit: 10,
      offset: 0,
    });
    expect(top.rows.map((r) => [r.artistName, r.listenCount])).toEqual([
      ["Artist 0", 1],
      ["Artist 1", 1],
    ]);
  });

  test("top recordings and releases", async () => {
    const rec = await repos.stats.top({
      userId,
      entity: "recordings",
      window,
      limit: 100,
      offset: 0,
    });
    expect(rec.total).toBe(10);
    expect(rec.rows[0]).toMatchObject({ listenCount: 1, trackName: expect.any(String) });
    const rel = await repos.stats.top({
      userId,
      entity: "releases",
      window,
      limit: 100,
      offset: 0,
    });
    // Only odd listens have a release: Album 1 (1,7 by Artist 1), Album 0 (3,9 by Artist 0), Album 2 (5 by Artist 2)
    expect(rel.total).toBe(3);
    expect(rel.rows.map((r) => [r.releaseName, r.listenCount])).toEqual([
      ["Album 0", 2],
      ["Album 1", 2],
      ["Album 2", 1],
    ]);
  });
});

describe("private flag", () => {
  test("setPrivate toggles and is returned with the user", async () => {
    expect((await repos.users.findByName("alice"))?.isPrivate).toBe(false);
    expect((await repos.users.setPrivate(userId, true))?.isPrivate).toBe(true);
    expect((await repos.users.findByAuthId("a1"))?.isPrivate).toBe(true);
    expect(await repos.users.setPrivate(9999, true)).toBeNull();
  });
});

describe("activity, summary, artist", () => {
  const DAY = 86_400;
  beforeEach(async () => {
    const at = [0, 60, DAY, DAY + 3600];
    await repos.listens.insertMany(
      userId,
      at.map((t, i) =>
        listen(i, {
          listenedAt: T0 + t,
          artistName: i < 3 ? "Air" : "Moby",
          trackName: `T${i % 2}`,
          releaseName: i === 0 ? null : "R",
        }),
      ),
      T0,
    );
  });
  const window = { fromTs: 0, toTs: T0 + 10 * DAY };

  test("activity groups by shifted day", async () => {
    const days = await repos.stats.activity({ userId, window, utcOffsetSeconds: 0 });
    const d0 = Math.floor(T0 / DAY);
    expect(days).toEqual([
      { day: d0, listenCount: 2 },
      { day: d0 + 1, listenCount: 2 },
    ]);
    // T0 is 22:13 UTC: +2 h pushes every listen to the next local day.
    const shifted = await repos.stats.activity({ userId, window, utcOffsetSeconds: 7200 });
    expect(shifted).toEqual([
      { day: d0 + 1, listenCount: 2 },
      { day: d0 + 2, listenCount: 2 },
    ]);
  });

  test("summary in one statement", async () => {
    db.roundTrips = 0;
    expect(await repos.stats.summary(userId, window)).toEqual({
      listenCount: 4,
      artistCount: 2,
      recordingCount: 3,
      releaseCount: 2,
      firstListenedAt: T0,
      lastListenedAt: T0 + DAY + 3600,
    });
    expect(db.roundTrips).toBe(1);
    expect((await repos.stats.summary(userId, { fromTs: 0, toTs: 1 })).listenCount).toBe(0);
  });

  test("artist detail with top tracks, one round trip, and the artist index is used", async () => {
    db.roundTrips = 0;
    const air = await repos.stats.artist({ userId, artistName: "Air", window, limit: 10 });
    expect(db.roundTrips).toBe(1);
    expect(air).toMatchObject({
      artistName: "Air",
      listenCount: 3,
      trackCount: 2,
      firstListenedAt: T0,
      lastListenedAt: T0 + DAY,
      topTracks: [
        { trackName: "T0", listenCount: 2, releaseName: "R" },
        { trackName: "T1", listenCount: 1 },
      ],
    });
    expect(
      await repos.stats.artist({ userId, artistName: "Nobody", window, limit: 10 }),
    ).toBeNull();
    const plan = db.raw
      .prepare(
        "EXPLAIN QUERY PLAN SELECT count(*) FROM listens WHERE user_id = 1 AND artist_name = 'Air' AND listened_at BETWEEN 0 AND 1",
      )
      .all() as { detail: string }[];
    expect(plan.map((p) => p.detail).join(" ")).toContain("listens_user_artist_time");
  });
});

describe("joint credits", () => {
  const JOINT = "Peso Pluma & Estevan Plazola";
  const all = { fromTs: 0, toTs: T0 + 100 };

  beforeEach(async () => {
    await repos.listens.insertMany(
      userId,
      [
        listen(1, { artistName: JOINT, trackName: "Duo", releaseName: "Split" }),
        listen(2, { artistName: "Peso Pluma", trackName: "Solo", releaseName: "Solo LP" }),
        listen(3, { artistName: "Simon & Garfunkel", trackName: "Boxer" }),
      ],
      T0,
    );
  });

  test("a joint listen counts for each artist; bands stay whole", async () => {
    const { rows, total } = await repos.stats.top({
      userId,
      entity: "artists",
      window: all,
      limit: 10,
      offset: 0,
    });
    expect(Object.fromEntries(rows.map((r) => [r.artistName, r.listenCount]))).toEqual({
      "Peso Pluma": 2,
      "Estevan Plazola": 1,
      "Simon & Garfunkel": 1,
    });
    expect(total).toBe(3);
    const summary = await repos.stats.summary(userId, all);
    expect(summary.listenCount).toBe(3);
    expect(summary.artistCount).toBe(3);
  });

  test("an album counts for its first credited artist; search lists each artist once", async () => {
    const { rows } = await repos.stats.top({
      userId,
      entity: "releases",
      window: all,
      limit: 10,
      offset: 0,
    });
    expect(rows.map((r) => `${r.artistName} / ${r.releaseName}`).sort()).toEqual([
      "Peso Pluma / Solo LP",
      "Peso Pluma / Split",
      "Simon & Garfunkel / Album 0",
    ]);
    const found = await repos.search.search(userId, "e", 10);
    expect(found.artists.map((a) => [a.artistName, a.listenCount])).toEqual(
      expect.arrayContaining([
        ["Peso Pluma", 2],
        ["Estevan Plazola", 1],
      ]),
    );
    expect(found.artists.some((a) => a.artistName === JOINT)).toBe(false);
    expect(found.albums.map((a) => a.artistName)).not.toContain(JOINT);
  });

  test("a track heard under its artist and under a joint credit is one track (Gárgolas)", async () => {
    await repos.listens.insertMany(
      userId,
      [
        listen(10, { artistName: "Yng Lvcas", trackName: "Gárgolas", releaseName: "Gárgolas" }),
        listen(11, { artistName: "Yng Lvcas", trackName: "Gárgolas", releaseName: "Gárgolas" }),
        listen(12, {
          artistName: "Yng Lvcas & FUFU",
          trackName: "Gárgolas",
          releaseName: "Gárgolas",
        }),
      ],
      T0,
    );
    const top = (entity: "recordings" | "releases") =>
      repos.stats.top({ userId, entity, window: all, limit: 10, offset: 0 });
    const tracks = (await top("recordings")).rows.filter((r) => r.trackName === "Gárgolas");
    expect(tracks.map((r) => [r.artistName, r.listenCount])).toEqual([["Yng Lvcas & FUFU", 3]]);
    const albums = (await top("releases")).rows.filter((r) => r.releaseName === "Gárgolas");
    expect(albums.map((r) => [r.artistName, r.listenCount])).toEqual([["Yng Lvcas", 3]]);
    const found = await repos.search.search(userId, "Gárgolas", 10);
    expect(found.tracks).toHaveLength(1);
    expect(found.albums.map((a) => [a.artistName, a.listenCount])).toEqual([["Yng Lvcas", 3]]);
  });

  test("a guest's page names the artist whose track and album it is, and counts agree", async () => {
    const song = { trackName: "Ran To Atlanta", releaseName: "ICEMAN" };
    const credit = "Drake, Future & Molly Santana";
    await repos.listens.insertMany(
      userId,
      [
        listen(20, { artistName: "Drake", ...song }),
        listen(21, { artistName: credit, ...song }),
        // Another artist's track of the same name, where Drake is the guest.
        listen(22, { artistName: "Zed & Drake", trackName: "Ran To Atlanta", releaseName: "Z" }),
      ],
      T0,
    );
    const page = (artistName: string) =>
      repos.stats.artist({ userId, artistName, window: all, limit: 10 });
    const guest = await page("Molly Santana");
    expect(guest?.topTracks.map((t) => [t.creditName, t.listenCount])).toEqual([[credit, 1]]);
    expect(guest?.albums.map((a) => [a.leadName, a.releaseName])).toEqual([["Drake", "ICEMAN"]]);
    const drake = await page("Drake");
    expect(drake?.topTracks.map((t) => [t.creditName, t.listenCount])).toEqual([
      [credit, 2],
      ["Zed & Drake", 1],
    ]);
    expect(drake?.trackCount).toBe(2);
    // The track is its first artist's: its page counts what the tops count, without the homonym Drake is a
    // guest of, and a guest has no page for it (their page links to Drake's).
    const track = (artistName: string) =>
      repos.insights.entity({
        userId,
        window: all,
        utcOffsetSeconds: 0,
        key: { artistName, trackName: "Ran To Atlanta" },
      });
    expect(await track("Drake")).toMatchObject({ credit, listenCount: 2, album: "ICEMAN" });
    expect(await track("Zed")).toMatchObject({ credit: "Zed & Drake", listenCount: 1, album: "Z" });
    expect(await track("Molly Santana")).toBeNull();
    const months = await repos.insights.timeline({
      userId,
      window: all,
      utcOffsetSeconds: 0,
      key: { artistName: "Drake", trackName: "Ran To Atlanta" },
      bucket: "year",
    });
    expect(months.reduce((n, m) => n + m.listenCount, 0)).toBe(2);
    // The summary counts tracks as the tops list them.
    const top = await repos.stats.top({
      userId,
      entity: "recordings",
      window: all,
      limit: 50,
      offset: 0,
    });
    expect((await repos.stats.summary(userId, all)).recordingCount).toBe(top.total);
  });

  test("learnCredits completes earlier listens of the same track, and no other version", async () => {
    const at = (t: number, artistName: string, trackName: string, releaseName: string | null) =>
      listen(t, { artistName, trackName, releaseName });
    await repos.listens.insertMany(
      userId,
      [
        at(30, "Drake", "Atlanta", "ICEMAN"),
        at(31, "Drake", "Atlanta", null),
        at(32, "Drake & Future", "Atlanta", "ICEMAN"),
        at(33, "Drake & Zed", "Atlanta", "ICEMAN"),
        at(34, "Taylor Swift", "Karma", "Midnights"),
        at(35, "Zara Larsson", "Midnight Sun", "Midnight Sun"),
      ],
      T0,
    );
    await repos.artists.names(
      [],
      [],
      [],
      [["taylor swift", "karma (feat. ice spice)", "Karma (feat. Ice Spice)"]],
    );
    const learn = (artistKey: string, track: string, credit: string, album: string | null) => ({
      key: [artistKey, track.toLowerCase()] as [string, string],
      track,
      credit,
      album,
      albumKey: album?.toLowerCase() ?? "",
    });
    const full = "Drake, Future & Molly Santana";
    db.roundTrips = 0;
    const known = await repos.artists.learnCredits(userId, [
      learn("drake", "Atlanta", full, "ICEMAN"),
      learn("taylor swift", "Karma", "Taylor Swift, Ice Spice", "Midnights"),
      learn("zara larsson", "Midnight Sun", "Zara Larsson & Muni Long", null),
      learn("new", "Song", "New & Guest", "A"),
    ]);
    expect(db.roundTrips).toBe(1);
    expect([...known.values()]).toEqual([
      { credit: full, albumKey: null },
      { credit: "New & Guest", albumKey: "a" },
    ]);
    const { listens } = await repos.listens.page({ userId, limit: 50 });
    const credit = (t: string) => listens.filter((l) => l.trackName === t).map((l) => l.artistName);
    expect(credit("Atlanta").sort()).toEqual([full, full, full, "Drake & Zed"].sort());
    expect(credit("Karma")).toEqual(["Taylor Swift"]);
    expect(credit("Midnight Sun")).toEqual(["Zara Larsson"]);
    const songs = await repos.artists.names([], [], [], [], [["drake", "atlanta"]]);
    expect([...songs.songs.values()]).toEqual([{ credit: full, albumKey: null }]);
  });

  test("tracks keep the credit as written", async () => {
    const { rows } = await repos.stats.top({
      userId,
      entity: "recordings",
      window: all,
      limit: 10,
      offset: 0,
    });
    expect(rows.map((r) => r.artistName).sort()).toEqual(
      [JOINT, "Peso Pluma", "Simon & Garfunkel"].sort(),
    );
  });

  test("an artist page includes joint credits", async () => {
    const page = await repos.stats.artist({
      userId,
      artistName: "Peso Pluma",
      window: all,
      limit: 10,
    });
    expect(page?.listenCount).toBe(2);
    expect(page?.topTracks.map((t) => t.trackName).sort()).toEqual(["Duo", "Solo"]);
    const partner = await repos.stats.artist({
      userId,
      artistName: "Estevan Plazola",
      window: all,
      limit: 10,
    });
    expect(partner?.listenCount).toBe(1);
  });

  test("a hidden artist takes their joint credits along; the version moves only when who is hidden changes", async () => {
    const version = async () => (await repos.users.findByName("alice"))!.hiddenVersion;
    const artists = async () =>
      (
        await repos.stats.top({ userId, entity: "artists", window: all, limit: 10, offset: 0 })
      ).rows.map((r) => r.artistName);
    await repos.choices.set(userId, "Estevan Plazola", "kept", T0);
    expect(await version()).toBe(0);
    db.roundTrips = 0;
    await repos.choices.set(userId, "Estevan Plazola", "hidden", T0);
    expect(db.roundTrips).toBe(1);
    await repos.choices.set(userId, "Estevan Plazola", "hidden", T0);
    expect(await version()).toBe(1);
    expect(await repos.choices.all(userId)).toEqual(new Map([["Estevan Plazola", "hidden"]]));
    // Peso Pluma keeps the listen they are alone on.
    expect((await artists()).sort()).toEqual(["Peso Pluma", "Simon & Garfunkel"]);
    const page = { userId, limit: 10 };
    expect((await repos.listens.page(page)).listens.map((l) => l.trackName)).toEqual([
      "Boxer",
      "Solo",
    ]);
    expect((await repos.listens.page(page)).oldestListenTs).toBe(T0 + 2);
    expect((await repos.listens.page({ ...page, includeHidden: true })).listens).toHaveLength(3);
    await repos.choices.clear(userId, "Estevan Plazola");
    expect(await version()).toBe(2);
    expect(await artists()).toHaveLength(3);
  });

  test("diversity counts listens once and artists per name", async () => {
    const d = await repos.insights.diversity({ userId, window: all, utcOffsetSeconds: 0 });
    expect(d.listenCount).toBe(3);
    expect(d.artistCount).toBe(3);
    expect(d.topArtistListens).toBe(2);
  });

  test("re-importing the same credit adds nothing twice", async () => {
    const inserted = await repos.listens.insertMany(
      userId,
      [listen(1, { artistName: JOINT, trackName: "Duo" })],
      T0,
    );
    expect(inserted).toBe(0);
    const { rows } = await repos.stats.top({
      userId,
      entity: "artists",
      window: all,
      limit: 10,
      offset: 0,
    });
    expect(rows.find((r) => r.artistName === "Estevan Plazola")?.listenCount).toBe(1);
  });
});

describe("year in review queries", () => {
  const JOINT = "Peso Pluma & Estevan Plazola";
  const q = (fromTs: number, toTs: number) => ({
    userId,
    window: { fromTs, toTs },
    utcOffsetSeconds: 0,
  });

  beforeEach(async () => {
    await repos.listens.insertMany(
      userId,
      [
        // Before the window: Peso Pluma (alone) and Air.
        listen(1, { artistName: "Peso Pluma", trackName: "Solo" }),
        listen(2, { artistName: "Air", trackName: "Alpha", additionalInfo: { duration_ms: 1000 } }),
        // In the window [10, 20]: a joint credit, Air again, and Moby twice.
        listen(10, { artistName: JOINT, trackName: "Duo" }),
        listen(11, { artistName: "Air", trackName: "Alpha", additionalInfo: { duration: 2 } }),
        listen(12, {
          artistName: "Moby",
          trackName: "Porcelain",
          additionalInfo: { duration_ms: 500 },
        }),
        listen(13, {
          artistName: "Moby",
          trackName: "Porcelain",
          additionalInfo: { duration_ms: 500 },
        }),
        // After the window: Moby once more (not counted for the window).
        listen(30, { artistName: "Moby", trackName: "Porcelain" }),
      ],
      T0,
    );
  });

  test("artist discoveries: new artists only, joint credits against their artists, counts in the window", async () => {
    const d = await repos.insights.discoveries({
      ...q(T0 + 10, T0 + 20),
      entity: "artists",
      limit: 10,
    });
    // Peso Pluma was heard before (alone), Air too: Moby and Estevan Plazola are new.
    expect(d.total).toBe(2);
    expect(d.items.map((i) => [i.artistName, i.listenCount])).toEqual([
      ["Moby", 2],
      ["Estevan Plazola", 1],
    ]);
  });

  test("track discoveries count listens in the window", async () => {
    const d = await repos.insights.discoveries({
      ...q(T0 + 10, T0 + 20),
      entity: "recordings",
      limit: 10,
    });
    expect(d.total).toBe(2);
    expect(d.items[0]).toMatchObject({
      artistName: "Moby",
      trackName: "Porcelain",
      listenCount: 2,
    });
  });

  test("ranking orders by listening time (estimated where missing), then listens", async () => {
    const { items: rows, total } = await repos.insights.ranking({
      ...q(T0 + 10, T0 + 20),
      entity: "artists",
      limit: 10,
    });
    expect(total).toBe(4);
    // Air: one long listen (2 s) before Moby: two short ones (1 s in all).
    expect(rows[0]).toMatchObject({ artistName: "Air", listeningTimeMs: 2000 });
    expect(rows[1]).toMatchObject({ artistName: "Moby", listenCount: 2, listeningTimeMs: 1000 });
    // The joint credit carries no duration: it counts as the window's average listen (1 s), never as 0.
    expect(rows.find((r) => r.artistName === "Peso Pluma")?.listeningTimeMs).toBe(1000);
  });

  test("listening time: a listen without a duration counts as its track's, else the window's average", async () => {
    // Measured: Air 2 s, Moby 2 × 0.5 s (3 listens, 3 s); the joint credit's listen counts as 1 s.
    expect(await repos.insights.duration(q(T0 + 10, T0 + 20))).toEqual({
      totalMs: 4000,
      listensWithDuration: 3,
    });
    // Moby's later listen has no duration: it counts as Moby's Porcelain (0.5 s).
    expect((await repos.insights.duration(q(T0 + 12, T0 + 30))).totalMs).toBe(1500);
    // No duration at all: nothing to go on.
    expect((await repos.insights.duration(q(T0, T0 + 1))).totalMs).toBe(0);
  });

  test("rankings and discoveries page without gaps or overlaps, ties included", async () => {
    await repos.listens.insertMany(
      userId,
      Array.from({ length: 7 }, (_, i) =>
        // The same second for all: only the names can order them.
        listen(15, { artistName: `Tie ${i}`, trackName: `Song ${i}` }),
      ),
      T0,
    );
    const window = q(T0 + 10, T0 + 20);
    const pages = async (
      read: (limit: number, offset: number) => Promise<{ total: number; items: object[] }>,
    ) => {
      const whole = await read(100, 0);
      const paged = [];
      for (let offset = 0; offset < whole.total; offset += 3) {
        const page = await read(3, offset);
        expect(page.total).toBe(whole.total);
        paged.push(...page.items);
      }
      expect(whole.items).toHaveLength(whole.total);
      expect(paged).toEqual(whole.items);
      return whole.total;
    };
    const { insights } = repos;
    expect(
      await pages((limit, offset) =>
        insights.ranking({ ...window, entity: "artists", limit, offset }),
      ),
    ).toBe(11);
    for (const [entity, total] of [
      ["artists", 9],
      ["recordings", 9],
    ] as const)
      expect(
        await pages((limit, offset) => insights.discoveries({ ...window, entity, limit, offset })),
      ).toBe(total);
  });

  test("years with listens: local time, empty years skipped, one round trip", async () => {
    const years = (utcOffsetSeconds: number) =>
      repos.insights.listeningYears({ userId, utcOffsetSeconds });
    const at = (iso: string) => Date.parse(iso) / 1000 - T0;
    await repos.listens.insertMany(
      userId,
      [
        listen(at("2017-06-01T00:00:00Z"), { trackName: "a" }),
        listen(at("2018-01-01T00:00:00Z"), { trackName: "b" }),
        listen(at("2020-02-29T12:00:00Z"), { trackName: "c" }),
        listen(at("2020-12-31T23:30:00Z"), { trackName: "d" }),
      ],
      T0,
    );
    db.roundTrips = 0;
    // T0 is in November 2023.
    expect(await years(0)).toEqual([2017, 2018, 2020, 2023]);
    expect(db.roundTrips).toBe(1);
    expect(await years(3600)).toEqual([2017, 2018, 2020, 2021, 2023]);
    expect(await years(-3600)).toEqual([2017, 2020, 2023]);
    expect(await repos.insights.listeningYears({ userId: 999, utcOffsetSeconds: 0 })).toEqual([]);
  });

  test("first listen of all time, in one seek", async () => {
    db.roundTrips = 0;
    expect(await repos.insights.firstListenedAt(userId)).toBe(T0 + 1);
    expect(db.roundTrips).toBe(1);
  });
});

describe("artist names", () => {
  test("names: the first name recorded for a key stays, artists and albums in one round trip", async () => {
    await repos.artists.names(
      [["desporutti", "Despo Rutti"]],
      [["taylorswift", "midnights", "Midnights"]],
      [["faussairebtb\u0000immullvad", "Faussaire BTB & Immullvad"]],
    );
    db.roundTrips = 0;
    const out = await repos.artists.names(
      [
        ["desporutti", "Despo' Rutti"],
        ["gfriend", "GFRIEND"],
      ],
      [
        ["taylorswift", "midnights", "midnights"],
        ["taylorswift", "lover", "Lover"],
      ],
      [["faussairebtb\u0000immullvad", "Immullvad & Faussaire BTB"]],
    );
    expect(out.credits).toEqual(
      new Map([["faussairebtb\u0000immullvad", "Faussaire BTB & Immullvad"]]),
    );
    expect(out.artists).toEqual(
      new Map([
        ["desporutti", "Despo Rutti"],
        ["gfriend", "GFRIEND"],
      ]),
    );
    expect(out.albums).toEqual(
      new Map([
        ["taylorswift\u0000midnights", "Midnights"],
        ["taylorswift\u0000lover", "Lover"],
      ]),
    );
    expect(db.roundTrips).toBe(1);
  });

  test("renameTracks moves listens and loved tracks credited first to the artist, in one round trip", async () => {
    await repos.listens.insertMany(
      userId,
      [
        listen(800, { artistName: "FUFU", trackName: "High" }),
        listen(801, { artistName: "FUFU & Tale$", trackName: "High" }),
        listen(802, { artistName: "Tale$ & FUFU", trackName: "High" }),
        listen(803, { artistName: "Lana", trackName: "High" }),
      ],
      T0,
    );
    const loved = (trackName: string) => ({
      artistName: "FUFU",
      trackName,
      releaseName: null,
      recordingMbid: null,
      releaseMbid: null,
      at: T0,
    });
    await repos.favourites.love(userId, loved("High"));
    await repos.favourites.love(userId, loved("HIGH"));
    const key: [string, string] = ["fufu", "high"];
    const first = await repos.artists.names([], [], [], [[...key, "High"]]);
    expect(first.tracks).toEqual(new Map([["fufu\u0000high", "High"]]));
    db.roundTrips = 0;
    await repos.artists.renameTracks(userId, [{ key, artist: "FUFU", from: "High", to: "HIGH" }]);
    expect(db.roundTrips).toBe(1);
    const { results } = await db
      .prepare("SELECT track_name FROM listens WHERE listened_at >= ?1 ORDER BY listened_at")
      .bind(T0 + 800)
      .all<{ track_name: string }>();
    expect(results.map((r) => r.track_name)).toEqual(["HIGH", "HIGH", "High", "High"]);
    expect((await repos.favourites.loved(userId, 10, 0)).items.map((t) => t.trackName)).toEqual([
      "HIGH",
    ]);
    const after = await repos.artists.names([], [], [], [[...key, "High"]]);
    expect(after.tracks.get("fufu\u0000high")).toBe("HIGH");
  });

  test("albumHasTrack looks at the artist's credit and its joint credits", async () => {
    await repos.listens.insertMany(
      userId,
      [
        listen(700, {
          artistName: "Taylor Swift & Ice Spice",
          trackName: "Karma",
          releaseName: "Midnights",
        }),
      ],
      T0,
    );
    expect(await repos.artists.albumHasTrack(userId, "Taylor Swift", "Midnights", "Karma")).toBe(
      true,
    );
    expect(
      await repos.artists.albumHasTrack(userId, "Taylor Swift", "Midnights", "Lavender Haze"),
    ).toBe(false);
  });

  test("sources ranks artists within each platform, in one round trip", async () => {
    const on = (service: string, artistName: string, i: number) =>
      listen(i, { artistName, additionalInfo: { music_service: service } });
    await repos.listens.insertMany(
      userId,
      [
        on("spotify.com", "Air", 1),
        on("spotify.com", "Air", 2),
        on("spotify.com", "Moby", 3),
        on("youtube.com", "Dido", 4),
      ],
      T0,
    );
    db.roundTrips = 0;
    const { counts, artists } = await repos.insights.sources({
      userId,
      window: { fromTs: 0, toTs: T0 + 100 },
      utcOffsetSeconds: 0,
      artists: 1,
    });
    expect(db.roundTrips).toBe(1);
    expect(counts.map((c) => [c.service, c.listenCount])).toEqual([
      ["spotify.com", 3],
      ["youtube.com", 1],
    ]);
    // One artist per platform, not the first artist of the window.
    expect(artists.map((a) => [a.service, a.artistName, a.listenCount])).toEqual([
      ["spotify.com", "Air", 2],
      ["youtube.com", "Dido", 1],
    ]);
  });

  test("lovedAt says when a track was loved, in one round trip", async () => {
    const track = {
      artistName: "FUFU",
      trackName: "FLAKKA",
      releaseName: null,
      recordingMbid: null,
      releaseMbid: null,
      at: T0 + 5,
    };
    await repos.favourites.love(userId, track);
    db.roundTrips = 0;
    expect(await repos.favourites.lovedAt(userId, "FUFU", "FLAKKA")).toBe(T0 + 5);
    expect(db.roundTrips).toBe(1);
    expect(await repos.favourites.lovedAt(userId, "FUFU", "Playboy")).toBeNull();
  });

  test("albumsOf gives the album of the titles heard on exactly one, in one round trip", async () => {
    const of = (i: number, trackName: string, releaseName: string | null) =>
      listen(i, { artistName: "Molly Santana", trackName, releaseName });
    await repos.listens.insertMany(
      userId,
      [
        of(900, "Windows Up", "Windows Up"),
        of(901, "Windows Up", null),
        of(902, "Chain Swangin", "Chain Swangin"),
        of(903, "Chain Swangin", "Molly Santana"),
        of(904, "Omelette", null),
      ],
      T0,
    );
    db.roundTrips = 0;
    const albums = await repos.artists.albumsOf(userId, [
      ["Molly Santana", "Windows Up"],
      ["Molly Santana", "Chain Swangin"],
      ["Molly Santana", "Omelette"],
    ]);
    expect(db.roundTrips).toBe(1);
    expect([...albums]).toEqual([["Molly Santana\u0000Windows Up", "Windows Up"]]);
  });

  test("renameAlbum moves the artist's listens, its joint credits' and the key to the fuller edition", async () => {
    await repos.listens.insertMany(
      userId,
      [
        listen(500, { artistName: "Taylor Swift", releaseName: "Midnights" }),
        listen(501, { artistName: "Taylor Swift & Ice Spice", releaseName: "Midnights" }),
        listen(502, { artistName: "Relaxing Piano", releaseName: "Midnights" }),
      ],
      T0,
    );
    await repos.artists.names([], [["taylorswift", "midnights", "Midnights"]]);
    db.roundTrips = 0;
    await repos.artists.renameAlbum(
      userId,
      ["taylorswift", "midnights"],
      "Taylor Swift",
      "Midnights",
      "Midnights (3am Edition)",
    );
    expect(db.roundTrips).toBe(1);
    const { results } = await db
      .prepare(
        "SELECT artist_name, release_name FROM listens WHERE listened_at >= ?1 ORDER BY listened_at",
      )
      .bind(T0 + 500)
      .all<{ artist_name: string; release_name: string }>();
    expect(results.map((r) => r.release_name)).toEqual([
      "Midnights (3am Edition)",
      "Midnights (3am Edition)",
      "Midnights",
    ]);
    const names = await repos.artists.names([], [["taylorswift", "midnights", "x"]]);
    expect(names.albums.get("taylorswift\u0000midnights")).toBe("Midnights (3am Edition)");
  });

  test("albums starting with a name, other artists only", async () => {
    await repos.listens.insertMany(
      userId,
      [
        listen(1, {
          artistName: "GFRIEND",
          releaseName: "여자친구 The 7th Mini Album 'FEVER SEASON'",
        }),
        listen(2, { artistName: "여자친구", releaseName: "여자친구 1st Mini Album" }),
        listen(3, { artistName: "Heize", releaseName: "She's Fine" }),
        listen(4, { artistName: "GFRIEND", releaseName: null }),
      ],
      T0,
    );
    expect(await repos.artists.albumsStartingWith(userId, "여자친구")).toEqual([
      { artist: "GFRIEND", album: "여자친구 The 7th Mini Album 'FEVER SEASON'" },
    ]);
    expect(await repos.artists.albumsStartingWith(userId, "헤이즈")).toEqual([]);
  });
});

describe("favourites", () => {
  const t = (track: string, at: number) => ({
    artistName: "Air",
    trackName: track,
    releaseName: null,
    recordingMbid: null,
    releaseMbid: null,
    at,
  });

  test("loved tracks: upsert keeps the first date, newest first, unlove", async () => {
    await repos.favourites.love(userId, t("One", 10));
    await repos.favourites.love(userId, { ...t("Two", 20), releaseName: "Moon Safari" });
    await repos.favourites.love(userId, t("One", 30));
    db.roundTrips = 0;
    const page = await repos.favourites.loved(userId, 10, 0);
    expect(db.roundTrips).toBe(1);
    expect(page.total).toBe(2);
    expect(page.items.map((i) => [i.trackName, i.at])).toEqual([
      ["Two", 20],
      ["One", 10],
    ]);
    await repos.favourites.unlove(userId, "Air", "Two");
    expect((await repos.favourites.loved(userId, 10, 0)).total).toBe(1);
  });

  test("obsession: set, replace, clear, and the history keeps every period", async () => {
    expect(await repos.favourites.obsession(userId)).toBeNull();
    await repos.favourites.setObsession(userId, t("One", 1000), 1000);
    await repos.favourites.setObsession(userId, t("One", 1000), 1100); // same track: same period
    await repos.favourites.setObsession(userId, t("Two", 2000), 2000);
    expect((await repos.favourites.obsession(userId))?.trackName).toBe("Two");
    await repos.favourites.setObsession(userId, null, 3000);
    expect(await repos.favourites.obsession(userId)).toBeNull();
    const history = await repos.favourites.obsessionHistory(userId, 10, 0, 9999);
    // One: 1000→2000, Two: 2000→3000: equal, the most recent wins.
    expect(history.longest?.trackName).toBe("Two");
    expect(history.total).toBe(2);
    expect(history.items.map((p) => [p.trackName, p.at, p.endedAt])).toEqual([
      ["Two", 2000, 3000],
      ["One", 1000, 2000],
    ]);
  });

  test("obsession history: misclicks leave no trace, a quick return resumes the period", async () => {
    // Kept 19 s then cleared: not recorded.
    await repos.favourites.setObsession(userId, t("One", 1000), 1000);
    await repos.favourites.setObsession(userId, null, 1019);
    expect((await repos.favourites.obsessionHistory(userId, 10, 0, 9999)).total).toBe(0);
    // Kept 5 min, cleared, set again 2 min later: one period, open again.
    await repos.favourites.setObsession(userId, t("One", 2000), 2000);
    await repos.favourites.setObsession(userId, null, 2300);
    await repos.favourites.setObsession(userId, t("One", 2420), 2420);
    let h = await repos.favourites.obsessionHistory(userId, 10, 0, 9999);
    expect(h.items.map((p) => [p.trackName, p.at, p.endedAt])).toEqual([["One", 2000, null]]);
    // Replaced by Two for 10 s, then back to One: Two is dropped and One continues.
    await repos.favourites.setObsession(userId, t("Two", 3000), 3000);
    await repos.favourites.setObsession(userId, t("One", 3010), 3010);
    h = await repos.favourites.obsessionHistory(userId, 10, 0, 9999);
    expect(h.items.map((p) => [p.trackName, p.at, p.endedAt])).toEqual([["One", 2000, null]]);
    // Coming back after 10 minutes is a new period.
    await repos.favourites.setObsession(userId, null, 4000);
    await repos.favourites.setObsession(userId, t("One", 5000), 5000);
    h = await repos.favourites.obsessionHistory(userId, 10, 0, 9999);
    expect(h.items.map((p) => [p.trackName, p.at, p.endedAt])).toEqual([
      ["One", 5000, null],
      ["One", 2000, 4000],
    ]);
    // A period can be deleted by its owner only.
    const old = h.items[1]!.id;
    expect(await repos.favourites.deleteObsessionPeriod(userId + 1, old)).toBe(false);
    expect(await repos.favourites.deleteObsessionPeriod(userId, old)).toBe(true);
    expect(await repos.favourites.deleteObsessionPeriod(userId, old)).toBe(false);
    expect((await repos.favourites.obsessionHistory(userId, 10, 0, 9999)).total).toBe(1);
  });
});

test("data_version moves with every real change to a user's listens", async () => {
  const v = async () => (await repos.users.findByName("alice"))!.dataVersion;
  const start = await v();
  await repos.listens.insertMany(userId, [listen(1), listen(2)], T0);
  const afterInsert = await v();
  expect(afterInsert).toBeGreaterThan(start);
  await repos.listens.insertMany(userId, [listen(1)], T0); // duplicate: nothing changes
  expect(await v()).toBe(afterInsert);
  await repos.listens.delete(userId, T0 + 1, "msid-1");
  expect(await v()).toBeGreaterThan(afterInsert);
});
