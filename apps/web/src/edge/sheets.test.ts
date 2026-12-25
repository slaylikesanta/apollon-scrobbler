import { describe, expect, test, vi } from "vite-plus/test";
import { findAlbumStory } from "./album-sheet.ts";
import { findArtistSheet } from "./artist-sheet.ts";
import { musicbrainz } from "./musicbrainz.ts";
import { findTrackCredits, findTrackSheet } from "./track-sheet.ts";
import { opening } from "./wikipedia.ts";

const noWait = async () => {};
/** Answers by the first part of the address that matches; anything else is a 404. */
const web = (answers: Record<string, unknown>) =>
  vi.fn(async (input: string) => {
    const url = decodeURIComponent(input);
    const found = Object.entries(answers).find(([part]) => url.includes(part));
    return found ? Response.json(found[1]) : new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;

const wiki = {
  wbgetentities: { entities: { Q1: { sitelinks: { frwiki: { title: "Air (groupe)" } } } } },
  "fr.wikipedia.org": { type: "standard", extract: "Air est un duo français." },
};
const story = {
  fr: { text: "Air est un duo français.", url: "https://fr.wikipedia.org/wiki/Air_(groupe)" },
};

describe("an artist", () => {
  const answers = {
    "/search/artist": {
      data: [
        { id: 1, name: "Air", nb_fan: 900 },
        { id: 2, name: "AIR", nb_fan: 10 },
      ],
    },
    "/artist/1/albums": { data: [{ title: "Somebody Else" }] },
    "/artist/2/albums": { data: [{ title: "Moon Safari (Deluxe)" }] },
    "deezer.com/artist/2&": {},
    "resource=https://www.deezer.com/artist/2": {
      relations: [{ artist: { id: "mb-air", name: "Air" } }],
    },
    "/ws/2/artist/mb-air": {
      type: "Group",
      country: "FR",
      "begin-area": { name: "Versailles" },
      "life-span": { begin: "1995", end: null, ended: false },
      genres: [
        { name: "downtempo", count: 2 },
        { name: "electronic", count: 9 },
      ],
      relations: [
        { type: "member of band", direction: "backward", ended: true, artist: { name: "Alex" } },
        {
          type: "member of band",
          direction: "backward",
          ended: false,
          artist: { name: "Nicolas" },
        },
        { type: "wikidata", url: { resource: "https://www.wikidata.org/wiki/Q1" } },
      ],
    },
    ...wiki,
  };

  test("the homonym who made the library's albums, then followed by links", async () => {
    expect(await findArtistSheet("Air", ["Moon Safari"], web(answers), noWait)).toEqual({
      kind: "group",
      country: "FR",
      from: "Versailles",
      begin: "1995",
      end: null,
      ended: false,
      genres: ["electronic", "downtempo"],
      members: [
        { name: "Nicolas", present: true },
        { name: "Alex", present: false },
      ],
      story,
    });
  });

  test("homonyms that nothing tells apart have no sheet", async () => {
    expect(await findArtistSheet("Air", ["Unknown"], web(answers), noWait)).toBeNull();
    expect(await findArtistSheet("Air", [], web(answers), noWait)).toBeNull();
  });
});

describe("a track", () => {
  const search = {
    data: [
      { id: 1, title: "Style (Live)", artist: { name: "Taylor Swift" }, album: { title: "1989" } },
      { id: 2, title: "Style", artist: { name: "A Cover Band" }, album: { title: "1989" } },
      { id: 3, title: "Style", artist: { name: "Taylor Swift" }, album: { title: "Hits" } },
      { id: 4, title: "Style", artist: { name: "Taylor Swift" }, album: { title: "1989" } },
    ],
  };
  const track = {
    duration: 231,
    release_date: "2014-10-27",
    album: { title: "1989" },
    isrc: "USCJY1431349",
  };

  test("the very song by the very artist, on the library's album, dated by its first release", async () => {
    const at = web({
      "/search?": search,
      "/track/3": { id: 3, ...track, release_date: "2014-08-18" },
      "/track/4": { id: 4, ...track },
    });
    expect(await findTrackSheet(["Taylor Swift"], "Style", "1989", at, noWait)).toEqual({
      duration: 231,
      releaseDate: "2014-08-18",
      album: "1989",
      isrc: "USCJY1431349",
    });
    expect(await findTrackSheet(["Taylor Swift"], "Red", null, at, noWait)).toBeNull();
  });

  test("credits: writers from the work, producers and mixers from the recording, each once", async () => {
    const jack = { artist: { name: "Jack" } };
    const at = web({
      "/isrc/": { recordings: [{ id: "rec" }] },
      "/recording/rec": {
        relations: [
          { type: "producer", ...jack },
          { type: "producer", ...jack },
          { type: "instrument", ...jack },
          { type: "mix", artist: { name: "Serban" } },
          { type: "performance", work: { relations: [{ type: "writer", ...jack }] } },
        ],
      },
    });
    expect(await findTrackCredits("X", at, noWait)).toEqual({
      writers: ["Jack"],
      producers: ["Jack"],
      mixers: ["Serban"],
    });
    expect(await findTrackCredits("X", web({}), noWait)).toBeNull();
  });
});

test("an album's story is reached by its bar code, when it names one album", async () => {
  const release = (id: string) => ({ "release-group": { id } });
  const group = {
    relations: [{ type: "wikidata", url: { resource: "https://www.wikidata.org/wiki/Q1" } }],
  };
  const at = (releases: unknown[]) =>
    web({ "/release?": { releases }, "/release-group/a": group, ...wiki });
  const find = (f: typeof fetch) => findAlbumStory("0724384497828", f, noWait);
  expect(await find(at([release("a"), release("a")]))).toEqual(story);
  expect(await find(at([release("a"), release("b")]))).toBeNull();
});

test("MusicBrainz busy is asked again, then is a failure and not a miss", async () => {
  let calls = 0;
  const busy = (until: number) =>
    vi.fn(async () =>
      ++calls > until ? Response.json({ ok: 1 }) : new Response("", { status: 503 }),
    ) as unknown as typeof fetch;
  expect(await musicbrainz("/x", busy(2), noWait)).toEqual({ ok: 1 });
  calls = 0;
  expect(await musicbrainz("/x", busy(99), noWait)).toBeUndefined();
  expect(calls).toBe(4);
});

test("a long opening stops at a sentence, never after an initial", () => {
  const first = `Produced by J. Cole ${"and friends ".repeat(20)}in Paris.`;
  expect(opening(`${first} ${"More words here ".repeat(30)}`)).toBe(first);
  expect(opening("Short.")).toBe("Short.");
});
