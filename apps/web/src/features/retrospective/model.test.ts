import { describe, expect, test } from "vite-plus/test";
import type { Wrapped } from "../../api/index.ts";
import { keyStats, peakMonths, weekdayNames, yearChoices } from "./model.ts";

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
    expect(stats[0]).toMatchObject({ change: 100 });
    expect(stats[1]).toMatchObject({ change: null });
    expect(stats[2]).toMatchObject({ change: -50 });
  });

  test("busiest months and weekday names", () => {
    expect(peakMonths(wrapped, 2)).toHaveLength(2);
    expect(weekdayNames()).toHaveLength(7);
  });
});
