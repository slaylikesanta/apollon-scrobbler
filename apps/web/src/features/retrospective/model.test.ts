import { describe, expect, test } from "vite-plus/test";
import type { Wrapped } from "../../api/index.ts";
import {
  dayChart,
  hourChart,
  minutesOrPlays,
  monthChart,
  parseYear,
  favourites,
  records,
  yearStatement,
  weekdayNames,
  yearPeriod,
  yearTabs,
  yearFigures,
} from "./model.ts";

import { statementText } from "../../ui/kit/statement.ts";

const nbsp = (s: string | undefined) => s?.replace(/[\u202f\u00a0]/g, " ");

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}`,
  listenCount: [5, 0, 30, 10, 0, 0, 0, 0, 0, 0, 0, 1][i]!,
  topArtist: i === 2 ? { artist: "JUL", listenCount: 20 } : null,
}));
const wrapped = {
  year: 2026,
  listenCount: 46,
  listeningTimeMs: 7_200_000,
  artistCount: 4,
  recordingCount: 9,
  releaseCount: 3,
  activeDays: 12,
  averagePerDay: 0.4,
  longestStreak: { days: 3, from: "2026-03-01", to: "2026-03-03" },
  busiestDay: { date: "2026-03-02", listenCount: 9 },
  longestSession: { listenCount: 7, startedAt: 1772481600, endedAt: 1772481600 + 7200 },
  favouriteHour: { hour: 22, listenCount: 8 },
  sessionCount: 5,
  firstListenedAt: 1767312000,
  newArtists: 2,
  newTracks: 5,
  from: 1767225600,
  to: 1798761599,
  topArtists: [{ artist: "JUL", listenCount: 30, listeningTimeMs: 3_600_000 }],
  topTracks: [
    {
      artist: "JUL",
      track: "Cantona",
      album: "Oubliez-moi",
      listenCount: 9,
      listeningTimeMs: 1_800_000,
    },
  ],
  topAlbums: [],
  topDiscoveries: [],
  hours: Array.from({ length: 24 }, (_, h) => (h === 22 ? 8 : h % 3)),
  weekdays: [1, 2, 3, 4, 5, 9, 2],
  months,
  previousYear: {
    year: 2025,
    listenCount: 23,
    artistCount: 8,
    recordingCount: 1,
    listeningTimeMs: 0,
    listenChange: 100,
    artistChange: -50,
    timeChange: null,
  },
} as unknown as Wrapped;

describe("retrospective", () => {
  test("years with listens, newest first, and the one shown", () => {
    const values = (years: number[], shown: number) =>
      yearTabs(years, shown, String).map((y) => Number(y.label));
    expect(values([2026, 2024, 2023], 2024)).toEqual([2026, 2024, 2023]);
    expect(values([2026, 2024], 2025)).toEqual([2026, 2025, 2024]);
    expect(values([], 2026)).toEqual([2026]);
  });

  test("one big figure, its meaning in a grey line, then four columns that all have a grey line", () => {
    expect(nbsp(statementText(yearStatement(wrapped)))).toMatch(
      /^En 2026, tu as écouté 120 minutes de musique, soit 1 jour/,
    );
    const figures = yearFigures(wrapped);
    expect(figures.map((f) => f.label)).toEqual([
      "Écoutes",
      "Artistes différents",
      "Titres différents",
      "Jours d'écoute",
    ]);
    expect(figures.every((f) => f.change || f.note)).toBe(true);
    expect(figures[0]?.change).toMatchObject({ up: true, against: "par rapport à 2025" });
    expect(nbsp(figures[2]?.change?.text)).toBe("+800 %");
  });

  test("listens make the big figure when no player reported durations", () => {
    const plain = { ...wrapped, listeningTimeMs: 0 };
    expect(nbsp(statementText(yearStatement(plain)))).toBe(
      "En 2026, tu comptes 46 écoutes, soit 0 par jour, +100 % par rapport à 2025.",
    );
    expect(yearFigures(plain)[0]?.label).toBe("Par jour");
  });

  test("each chart highlights its peak and says it in one sentence", () => {
    const months = monthChart(wrapped);
    expect(months.bars).toHaveLength(12);
    expect(months.bars.filter((b) => b.highlight)).toHaveLength(1);
    expect(months.bars[2]?.highlight).toBe(true);
    expect(months.bars[0]?.label).toBe("J");
    expect(months.takeaway).toContain("JUL");
    expect(hourChart(wrapped).takeaway).toBe("Tu écoutes surtout vers 22 h.");
    expect(dayChart(wrapped).takeaway).toBe("Ton jour, c'est le samedi.");
    expect(weekdayNames()).toHaveLength(7);
  });

  test("no peak and no sentence for an empty year", () => {
    const empty = {
      ...wrapped,
      months: months.map((x) => ({ ...x, listenCount: 0 })),
      hours: Array(24).fill(0),
    };
    expect(monthChart(empty).takeaway).toBeNull();
    expect(monthChart(empty).bars.some((b) => b.highlight)).toBe(false);
    expect(hourChart(empty).takeaway).toBeNull();
  });

  test("favourites: compact rows with the same two measures, and links", () => {
    const cards = favourites(wrapped, "this_year");
    expect(cards.map((c) => c.label)).toEqual(["Artiste de l'année", "Titre de l'année"]);
    expect(nbsp(cards[0]?.detail)).toBe("60 min · 30 écoutes");
    expect(cards[0]?.href).toContain("artist=JUL");
    // A track without a sleeve shows its artist's photo.
    expect(cards[1]).toMatchObject({ fallback: { kind: "artist", artist: "JUL" } });
  });

  test("a track of the year from the album of the year is told on the album: no picture twice", () => {
    const led = months.map((x, i) => ({
      ...x,
      topArtist: { artist: i < 9 ? "JUL" : "SCH", listenCount: 1 },
    }));
    const album = { artist: "JUL", album: "Oubliez-moi", listenCount: 20, listeningTimeMs: 0 };
    const cards = favourites({ ...wrapped, topAlbums: [album], months: led }, "this_year");
    expect(cards.map((c) => c.label)).toEqual([
      "Artiste de l'année",
      "Album de l'année",
      "Le plus fidèle",
    ]);
    expect(cards[1]?.detail).toBe("Dont Cantona, ton titre de l'année");
    expect(cards[2]).toMatchObject({ title: "SCH", detail: "En tête 3 mois sur 12" });
  });

  test("records fill whole rows of three, the record day carrying that day's session", () => {
    const rows = records(wrapped);
    expect(rows.map((r) => r.label)).toEqual([
      "Plus longue série",
      "Journée record",
      "Mois le plus fort",
      "Jour préféré",
      "Heure préférée",
      "Sessions d'écoute",
    ]);
    expect(nbsp(rows[1]?.detail)).toBe("2 mars 2026 · 2 h d'écoute d'affilée");
    expect(rows[2]).toMatchObject({ value: "Mars", detail: "30 écoutes, porté par JUL" });
    expect(rows[3]?.value).toBe("Samedi");
    expect(records({ ...wrapped, sessionCount: 0, favouriteHour: null })).toHaveLength(3);
  });
});

describe("amounts and years", () => {
  test("minutes when known, else listens", () => {
    expect(minutesOrPlays(120_000, 3)).toBe("2 minutes");
    expect(minutesOrPlays(0, 3)).toBe("3 écoutes");
  });

  test("the year comes from the address, else this year", () => {
    expect(parseYear("2024", 2026)).toBe(2024);
    expect(parseYear("2031", 2026)).toBe(2026);
    expect(parseYear("1999", 2026)).toBe(2026);
    expect(parseYear("abc", 2026)).toBe(2026);
    expect(parseYear(null, 2026)).toBe(2026);
  });
});

test("a past year opens the explorer on that year, the current one on this year", () => {
  expect(yearPeriod(2024, 2026)).toBe("2024");
  expect(yearPeriod(2026, 2026)).toBe("this_year");
});
