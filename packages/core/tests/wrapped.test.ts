import { describe, expect, test } from "vite-plus/test";
import { assembleWrapped, type WrappedInput } from "../src/insights/wrapped.ts";

const summary = (listenCount: number, artistCount = 0) => ({
  listenCount,
  artistCount,
  recordingCount: 0,
  releaseCount: 0,
  firstListenedAt: null,
  lastListenedAt: null,
});
const day = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
const empty: WrappedInput = {
  year: 2026,
  offset: 3600,
  window: { fromTs: Date.UTC(2026, 0, 1) / 1000 - 3600, toTs: Date.UTC(2027, 0, 1) / 1000 - 3601 },
  now: Date.UTC(2026, 0, 10, 12) / 1000,
  firstListenedAt: null,
  summary: summary(0),
  durationMs: 0,
  days: [],
  months: [],
  clock: [],
  monthTopArtists: [],
  artists: { total: 0, items: [] },
  tracks: { total: 0, items: [] },
  albums: { total: 0, items: [] },
  newArtists: { total: 0, items: [] },
  newTracks: { total: 0, items: [] },
  sessions: { sessionCount: 0, averageListens: 0, averageDurationSeconds: 0, longest: null },
  previous: { summary: summary(0), durationMs: 0 },
};

describe("year in review", () => {
  test("an empty year still has twelve months, and nothing to compare", () => {
    const w = assembleWrapped(empty);
    expect(w.months.map((m) => m.listenCount)).toEqual(Array(12).fill(0));
    expect(w.months[0]!.month).toBe("2026-01");
    expect(w.favouriteHour).toBeNull();
    expect(w.longestStreak).toBeNull();
    expect(w.previousYear).toBeNull();
    expect(w.firstYear).toBe(2026);
  });

  test("streak, clock, averages and the comparison with the year before", () => {
    const w = assembleWrapped({
      ...empty,
      firstListenedAt: Date.UTC(2023, 5, 1) / 1000,
      summary: summary(20, 4),
      durationMs: 3000,
      days: ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-07"].map((d) => ({
        key: day(d),
        listenCount: 5,
      })),
      months: [{ key: "2026-01", listenCount: 20 }],
      clock: [
        { key: 0, hour: 22, listenCount: 15 },
        { key: 3, hour: 8, listenCount: 5 },
      ],
      monthTopArtists: [
        { period: "2026-01", rank: 1, artistName: "Air", listenCount: 9, trackName: null },
      ],
      previous: { summary: summary(10, 8), durationMs: 1500 },
    });
    expect(w.firstYear).toBe(2023);
    expect(w.longestStreak).toEqual({ days: 3, from: "2026-01-01", to: "2026-01-03" });
    expect(w.activeDays).toBe(4);
    expect(w.averagePerDay).toBe(2); // 20 listens over the 10 days elapsed
    expect(w.favouriteHour).toEqual({ hour: 22, listenCount: 15 });
    expect(w.weekdays).toEqual([15, 0, 0, 5, 0, 0, 0]);
    expect(w.months[0]!.topArtist).toEqual({ artist: "Air", listenCount: 9 });
    expect(w.previousYear).toMatchObject({
      year: 2025,
      listenChange: 100,
      artistChange: -50,
      timeChange: 100,
    });
  });
});
