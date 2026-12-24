import { expect, test } from "vite-plus/test";
import { statementText } from "../../ui/kit/statement.ts";
import { clientRows, platformRows, sourcesStatement, yearRows } from "./sources.ts";

const sources = {
  total: 100,
  platforms: [
    { platform: "Spotify", listenCount: 55, artists: [{ artist: "JUL", listenCount: 12 }] },
    { platform: "Apple Music", listenCount: 30, artists: [] },
    { platform: null, listenCount: 10, artists: [] },
    { platform: "YouTube", listenCount: 5, artists: [] },
  ],
  clients: [
    { client: "import", listenCount: 90 },
    { client: "YTMusic Last.fm", listenCount: 6 },
    { client: null, listenCount: 4 },
  ],
  years: [
    {
      year: 2019,
      listenCount: 60,
      platforms: [
        { platform: "Spotify", listenCount: 55 },
        { platform: "YouTube", listenCount: 5 },
      ],
    },
    {
      year: 2020,
      listenCount: 40,
      platforms: [
        { platform: "Apple Music", listenCount: 30 },
        { platform: null, listenCount: 10 },
      ],
    },
  ],
};

test("the sentence names the two first platforms the listens name", () => {
  expect(statementText(sourcesStatement(sources))).toMatch(
    /^Spotify compte pour 55\s%.*Apple Music pour 30\s%\.$/,
  );
  expect(
    statementText(
      sourcesStatement({ total: 3, platforms: [{ platform: null, listenCount: 3, artists: [] }] }),
    ),
  ).not.toContain("%");
});

test("platforms keep their rank as their tone; listens naming none take the last one", () => {
  const rows = platformRows(sources);
  expect(rows.map((r) => [r.name, r.tone, r.bar])).toEqual([
    ["Spotify", 0, "100%"],
    ["Apple Music", 1, "55%"],
    ["Sans source", 5, "18%"],
    ["YouTube", 2, "9%"],
  ]);
  expect(rows[3]?.share).toMatch(/^5\s%$/);
  expect(platformRows(sources, "this_year")[0]?.artists).toEqual([
    { name: "JUL", href: "/explore?period=this_year&artist=JUL", detail: "12 écoutes" },
  ]);
});

test("years come newest first, their platforms in the period's order and tones", () => {
  const [last, first] = yearRows(sources);
  expect(last?.year).toBe(2020);
  expect(last?.lead).toMatch(/^Apple Music · 75\s%$/);
  expect(last?.parts.map((p) => [p.name, p.tone, p.weight])).toEqual([
    ["Apple Music", 1, 30],
    ["Sans source", 5, 10],
  ]);
  expect(first?.parts.map((p) => p.tone)).toEqual([0, 2]);
});

test("clients take their short names", () => {
  expect(clientRows(sources).map((r) => r.name)).toEqual(["Import", "iPhone", "Sans source"]);
  const few = clientRows({ total: 100_000, clients: [{ client: "Reverb", listenCount: 27 }] });
  expect(few[0]?.share).toMatch(/^< 0,1\s%$/);
});
