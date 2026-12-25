import { describe, expect, test, vi } from "vite-plus/test";
import { findAlbumStory } from "./album-sheet.ts";
import { findArtistSheet } from "./artist-sheet.ts";
import { findGeniusCredits } from "./genius.ts";
import { musicbrainz } from "./musicbrainz.ts";
import { findRecordingCredits, findTrackCredits, findTrackSheet } from "./track-sheet.ts";
import { findOnWikidata } from "./wikidata.ts";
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
    "haswbstatement:P2722=2": { query: { search: [] } },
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
      deezerId: 2,
      kind: "group",
      country: { fr: "France", en: "France" },
      from: { fr: "Versailles", en: "Versailles" },
      begin: "1995",
      end: null,
      genres: [
        { fr: "electronic", en: "electronic" },
        { fr: "downtempo", en: "downtempo" },
      ],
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

describe("an artist on Wikidata", () => {
  const item = (id: string, more: object = {}) => ({
    rank: "normal",
    mainsnak: { datavalue: { value: { id } } },
    ...more,
  });
  const time = (at: string, precision: number) => ({
    rank: "normal",
    mainsnak: { datavalue: { value: { time: `+${at}T00:00:00Z`, precision } } },
  });
  const label = (fr: string, en = fr) => ({ labels: { fr: { value: fr }, en: { value: en } } });
  const on = (claims: object, search: unknown[] = [{ title: "Q1" }]) =>
    web({
      "haswbstatement:P2722=7": { query: { search } },
      "props=claims": {
        entities: { Q1: { claims, sitelinks: { frwiki: { title: "Air (groupe)" } } } },
      },
      "props=labels": {
        entities: {
          Q30: label("États-Unis", "United States"),
          Q2: label("West Reading"),
          Q3: label("Reading Hospital"),
          Q4: label("pop", "pop music"),
          Q6: label("Nicolas"),
          Q7: label("Alex"),
        },
      },
      ...wiki,
    });

  test("a person: names in both languages, the town and not the hospital", async () => {
    const at = on({
      P31: [item("Q5")],
      P569: [time("1989-12-13", 11)],
      P19: [item("Q2"), item("Q3", { rank: "preferred", qualifiers: { P7452: [] } })],
      P27: [item("Q9", { rank: "deprecated" }), item("Q30")],
      P136: [item("Q4")],
    });
    expect(await findOnWikidata(7, at, noWait)).toEqual({
      deezerId: 7,
      kind: "person",
      country: { fr: "États-Unis", en: "United States" },
      from: { fr: "West Reading", en: "West Reading" },
      begin: "1989-12-13",
      end: null,
      genres: [{ fr: "pop", en: "pop music" }],
      members: [],
      story,
    });
  });

  test("a group: a year only, present members before former ones", async () => {
    const at = on({
      P31: [item("Q215380")],
      P571: [time("1995-00-00", 9)],
      P527: [item("Q7", { qualifiers: { P582: [] } }), item("Q6")],
    });
    expect(await findOnWikidata(7, at, noWait)).toMatchObject({
      kind: "group",
      begin: "1995",
      members: [
        { name: "Nicolas", present: true },
        { name: "Alex", present: false },
      ],
    });
  });

  test("no item, or several, is a miss; an error answered with 200 is a failure", async () => {
    expect(await findOnWikidata(7, on({}, []), noWait)).toBeNull();
    expect(await findOnWikidata(7, on({}, [{ title: "Q1" }, { title: "Q2" }]), noWait)).toBeNull();
    const busy = web({ haswbstatement: { error: { code: "ratelimited" } } });
    expect(await findOnWikidata(7, busy, noWait)).toBeUndefined();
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
    expect(await findRecordingCredits("X", at, noWait)).toEqual({
      writers: ["Jack"],
      producers: ["Jack"],
      mixers: ["Serban"],
      samples: [],
      source: { name: "MusicBrainz", url: "https://musicbrainz.org/recording/rec" },
    });
    expect(await findRecordingCredits("X", web({}), noWait)).toBeNull();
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

describe("credits from Genius", () => {
  const hit = (id: number, title: string, name: string) => ({
    result: { id, title, primary_artist: { name } },
  });
  const search = {
    response: {
      hits: [
        hit(1, "FIELD TRIP (Demo)", "¥$, Kanye West & Ty Dolla $ign"),
        hit(2, "FIELD TRIP", "Genius Traducciones"),
        hit(3, "FIELD TRIP", "¥$, Kanye West & Ty Dolla $ign"),
      ],
    },
  };
  const song = {
    title: "FIELD TRIP",
    url: "https://genius.com/field-trip",
    writer_artists: [{ name: "Ye" }],
    producer_artists: [{ name: "Ye" }, { name: "Wheezy" }],
    custom_performances: [
      { label: "Mixing Engineer", artists: [{ name: "Mike" }] },
      { label: "Label", artists: [{ name: "YZY" }] },
    ],
    song_relationships: [
      {
        relationship_type: "samples",
        songs: [{ title: "Machine Gun", primary_artist: { name: "Portishead" } }],
      },
      { relationship_type: "sampled_in", songs: [{ title: "No", primary_artist: { name: "No" } }] },
    ],
  };
  const credits = {
    writers: ["Ye"],
    producers: ["Ye", "Wheezy"],
    mixers: ["Mike"],
    samples: [{ title: "Machine Gun", artist: "Portishead" }],
    source: { name: "Genius", url: "https://genius.com/field-trip" },
  };

  test("the very song by the very artist, not its demo nor its translation", async () => {
    const at = web({ "/search?": search, "/songs/3": { response: { song } } });
    expect(await findGeniusCredits(["¥$"], "Field Trip", "t", at)).toEqual(credits);
    expect(await findGeniusCredits(["Somebody"], "Field Trip", "t", at)).toBeNull();
  });

  test("a song without credits is a miss, a refusal is a failure", async () => {
    const empty = web({ "/search?": search, "/songs/3": { response: { song: { title: "x" } } } });
    expect(await findGeniusCredits(["¥$"], "Field Trip", "t", empty)).toBeNull();
    expect(await findGeniusCredits(["¥$"], "Field Trip", "t", web({}))).toBeUndefined();
  });

  test("MusicBrainz only when Genius has nothing; a failure is never kept as a miss", async () => {
    const none = web({});
    const from = (g: typeof credits | null | undefined) =>
      findTrackCredits(async () => g, Promise.resolve("X"), none, noWait);
    expect(await from(credits)).toEqual(credits);
    expect(none).not.toHaveBeenCalled();
    expect(await from(null)).toBeNull();
    expect(await from(undefined)).toBeUndefined();
  });
});
