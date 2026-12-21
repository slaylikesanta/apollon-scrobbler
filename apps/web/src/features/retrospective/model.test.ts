import { describe, expect, test } from "vite-plus/test";
import type { Wrapped } from "../../api/index.ts";
import {
  dayChart,
  hourChart,
  minutesOrPlays,
  monthChart,
  parseYear,
  records,
  weekdayNames,
  yearChoices,
  yearFigures,
} from "./model.ts";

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
  firstListenedAt: 1767312000,
  newArtists: 2,
  newTracks: 5,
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
  test("years from the first listen to now, newest first", () => {
    expect(yearChoices(2023, 2026)).toEqual([2026, 2025, 2024, 2023]);
    expect(yearChoices(2027, 2026)).toEqual([2026]);
  });

  test("one lead figure (minutes), then four, with changes against the year before", () => {
    const { lead, figures } = yearFigures(wrapped);
    expect(lead.value.replace(/[\u202f\u00a0]/g, " ")).toBe("120 minutes");
    expect(lead.change).toBeUndefined();
    expect(figures).toHaveLength(4);
    expect(figures[0]?.change).toMatchObject({ up: true, text: "+100\u00a0%" });
    expect(figures[1]?.change).toMatchObject({ up: false });
  });

  test("listens lead when no player reported durations", () => {
    const { lead, figures } = yearFigures({ ...wrapped, listeningTimeMs: 0 });
    expect(lead.label).toBe("Écoutes");
    expect(figures.map((f) => f.label)).not.toContain("Écoutes");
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

  test("records, most telling first", () => {
    expect(records(wrapped).map((r) => r.label)).toEqual([
      "Plus longue série",
      "Jour le plus chargé",
      "Première écoute de l'année",
      "Découvertes",
    ]);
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
    expect(parseYear("abc", 2026)).toBe(2026);
    expect(parseYear(null, 2026)).toBe(2026);
  });
});
