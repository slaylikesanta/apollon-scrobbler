import { describe, expect, test } from "vite-plus/test";
import type { Wrapped } from "../../api/index.ts";
import {
  keyStats,
  peakMonths,
  weekdayNames,
  yearChoices,
  minutesOrPlays,
  parseYear,
} from "./model.ts";

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}`,
  listenCount: [5, 0, 30, 10, 0, 0, 0, 0, 0, 0, 0, 1][i]!,
  topArtist: null,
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

  test("headline figures carry the change against the year before", () => {
    const stats = keyStats(wrapped);
    expect(stats).toHaveLength(8);
    expect(stats[0]?.change).toMatchObject({ up: true, text: "+100\u00a0%" });
    expect(stats[1]?.change).toBeUndefined();
    expect(stats[2]?.change).toMatchObject({ up: false });
  });

  test("busiest months and weekday names", () => {
    expect(peakMonths(wrapped, 2)).toHaveLength(2);
    expect(weekdayNames()).toHaveLength(7);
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
