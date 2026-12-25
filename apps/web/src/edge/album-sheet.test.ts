import { describe, expect, test, vi } from "vite-plus/test";
import {
  findAlbumSheet,
  findReleaseTypes,
  pickAlbum,
  plainAlbum,
  releaseType,
} from "./album-sheet.ts";
import { createCatalogue } from "./catalogue.ts";
import type { ArtworkBucket } from "./covers.ts";

const DAY = 86_400_000;
const noWait = async () => {};
const item = (id: number, artist: string, title: string, record_type = "album") => ({
  id,
  title,
  record_type,
  artist: { name: artist },
});
const picked = (id: number, artist: string, title: string, type: "album" | "ep" | "single") => ({
  id,
  artist,
  title,
  type,
});

/** Deezer with these search results; every album has two tracks. */
const deezer = (results: unknown[], sheet: object = {}) =>
  vi.fn(async (input: string) => {
    if (input.includes("/search/album")) return Response.json({ data: results });
    if (input.includes("/tracks"))
      return Response.json({
        data: [
          { title: "One", duration: 100 },
          { title: "Two", duration: 50 },
        ],
      });
    const id = Number(input.split("/").pop());
    return Response.json({
      id,
      record_type: "album",
      label: "L",
      genres: { data: [{ name: "Electro" }] },
      upc: "724384497828",
      release_date: "2012-10-22",
      duration: 150,
      ...sheet,
    });
  });
const as = (f: unknown) => f as typeof fetch;

function memoryBucket(): ArtworkBucket {
  const objects = new Map<string, string>();
  return {
    async get(key) {
      const o = objects.get(key);
      return o === undefined
        ? null
        : {
            body: null,
            arrayBuffer: async () => new TextEncoder().encode(o).buffer as ArrayBuffer,
          };
    },
    async put(key, value) {
      objects.set(key, value as string);
    },
  };
}

describe("which album", () => {
  const reds = [
    picked(1, "Taylor Swift", "Red (Taylor’s Version)", "album"),
    picked(2, "Taylor Swift", "Red (Deluxe Edition)", "album"),
    picked(3, "Taylor Swift", "Red", "single"),
    picked(4, "Taylor Swift", "Red", "album"),
    picked(5, "Big Red Machine", "Red", "album"),
  ];
  const pick = (album: string, from = reds) => pickAlbum(from, album, ["Taylor Swift"])?.id;

  test("the very name first, an album before a single, and never another version or artist", () => {
    expect(pick("Red")).toBe(4);
    expect(pick("Red (Taylor's Version)")).toBe(1);
    expect(pick("Red", reds.slice(0, 2))).toBe(2);
    expect(pick("Red", [reds[0]!, reds[4]!])).toBeUndefined();
    expect(pick("Re")).toBeUndefined();
  });

  test("an edition's plain name", () => {
    expect(plainAlbum("Red (Deluxe Edition)")).toBe("Red");
    expect(plainAlbum("Lemon - Single")).toBe("Lemon");
    expect(plainAlbum("Red (Taylor's Version)")).toBe("Red (Taylor's Version)");
  });
});

describe("the sheet", () => {
  test("type, date, label, length and tracks", async () => {
    const fetcher = deezer([item(4, "Air", "Moon Safari")]);
    expect(await findAlbumSheet("Air", "Moon Safari", as(fetcher), noWait)).toEqual({
      type: "album",
      releaseDate: "2012-10-22",
      label: "L",
      genres: ["Electro"],
      upc: "724384497828",
      duration: 150,
      tracks: [
        { title: "One", duration: 100 },
        { title: "Two", duration: 50 },
      ],
    });
  });

  test("the loose search finds what the precise one misses, under the same strict names", async () => {
    const hndrxx = deezer([item(7, "Future", "HNDRXX"), item(8, "Future", "HNDRXX Live")]);
    const loose = as(async (input: string) =>
      decodeURIComponent(input).includes('artist:"') ? Response.json({ data: [] }) : hndrxx(input),
    );
    expect(await findAlbumSheet("Future", "HNDRXX", loose, noWait)).toMatchObject({ label: "L" });
    expect(await findAlbumSheet("Future", "HNDR", loose, noWait)).toBeNull();
  });

  test("an unknown date is none", async () => {
    const fetcher = deezer([item(4, "Air", "X")], { release_date: "0000-00-00" });
    expect((await findAlbumSheet("Air", "X", as(fetcher), noWait))?.releaseDate).toBeNull();
  });

  test("an artist in another script is accepted only through MusicBrainz's aliases", async () => {
    const base = deezer([item(4, "HEIZE", "Undo")]);
    const withNames = (names: string[]) =>
      as(async (input: string) =>
        input.includes("musicbrainz")
          ? Response.json({
              artists: [{ name: "헤이즈", aliases: names.map((name) => ({ name })) }],
            })
          : base(input),
      );
    expect(await findAlbumSheet("헤이즈", "Undo", withNames(["Heize"]), noWait)).toMatchObject({
      label: "L",
    });
    expect(await findAlbumSheet("헤이즈", "Undo", withNames(["Other"]), noWait)).toBeNull();
  });
});

describe("storage", () => {
  test("found once, looked up again when old, and kept when Deezer is down", async () => {
    const bucket = memoryBucket();
    const fetcher = deezer([item(4, "Air", "Moon Safari")]);
    const at = (now: number, f: unknown = fetcher) =>
      createCatalogue({ bucket, fetcher: as(f), sleep: noWait, now: () => now }).albumSheet(
        "Air",
        "Moon Safari",
      );
    const first = await at(0);
    expect(first?.tracks).toHaveLength(2);
    const calls = fetcher.mock.calls.length;
    expect(await at(DAY)).toEqual(first);
    expect(fetcher.mock.calls.length).toBe(calls);
    const down = async () => new Response(null, { status: 500 });
    expect(await at(100 * DAY, down)).toEqual(first);
    await at(100 * DAY);
    expect(fetcher.mock.calls.length).toBeGreaterThan(calls);
  });

  test("a miss is remembered, a failure is not", async () => {
    const bucket = memoryBucket();
    const none = deezer([]);
    const down = vi.fn(async () => new Response(null, { status: 500 }));
    const ask = (f: unknown, now = 0) =>
      createCatalogue({ bucket, fetcher: as(f), sleep: noWait, now: () => now }).albumSheet(
        "Nobody",
        "Nothing",
      );
    expect(await ask(down)).toBeNull();
    expect(await ask(none)).toBeNull();
    const calls = none.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    await ask(none, DAY);
    expect(none.mock.calls.length).toBe(calls);
    await ask(none, 8 * DAY);
    expect(none.mock.calls.length).toBeGreaterThan(calls);
  });
});

describe("an artist's releases by type", () => {
  const artists = [
    { id: 1, name: "Air", nb_fan: 10 },
    { id: 2, name: "AIR", nb_fan: 900 },
    { id: 3, name: "Air Supply", nb_fan: 9000 },
  ];
  const lists: Record<string, [string, string][]> = {
    1: [
      ["Moon Safari", "single"],
      ["Other", "ep"],
    ],
    2: [
      ["Moon Safari", "single"],
      ["Moon Safari", "album"],
      ["Best of", "compile"],
    ],
    3: [["Lost in Love", "album"]],
  };
  const fetcher = as(async (input: string) => {
    if (input.includes("/search/artist")) return Response.json({ data: artists });
    const id = /artist\/(\d+)\/albums/.exec(input)![1]!;
    return Response.json({
      data: lists[id]!.map(([title, record_type]) => ({ title, record_type })),
    });
  });

  test("the album over its single, the most followed homonym first, no other name", async () => {
    expect(await findReleaseTypes("Air", fetcher, noWait)).toEqual({
      "moon safari": "album",
      "best of": "album",
      other: "ep",
    });
  });

  test("an unknown artist is a miss, a failure is not", async () => {
    expect(await findReleaseTypes("Nobody", fetcher, noWait)).toBeNull();
    const down = as(async () => new Response(null, { status: 500 }));
    expect(await findReleaseTypes("Air", down, noWait)).toBeUndefined();
  });

  test("a release is read by its name, then its plain name", () => {
    const types = { red: "album", "red deluxe edition": "ep" } as const;
    expect(releaseType(types, "Red (Deluxe Edition)")).toBe("ep");
    expect(releaseType(types, "Red (Bonus Tracks)")).toBe("album");
    expect(releaseType(types, "Red (Taylor's Version)")).toBeUndefined();
    expect(releaseType(types, "constructor")).toBeUndefined();
  });
});
