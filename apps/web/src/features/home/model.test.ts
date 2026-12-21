import { expect, test } from "vite-plus/test";
import { percent, share, summaryBand } from "./model.ts";

const nbsp = (s: string | undefined) => s?.replace(/[\u202f\u00a0]/g, " ");

const input = {
  summary: {
    listenCount: 1204,
    listeningTime: { totalMs: 230_040_000, listensWithDuration: 1204 },
    artistCount: 87,
    recordingCount: 412,
  },
  artists: [{ artist: "JUL", listenCount: 301 }],
  streaks: { current: { days: 5 }, longest: { days: 21 } },
};

test("the band: time, listens, leading artist with their share, streak with the record", () => {
  const [time, listens, artist, streak] = summaryBand(input, "this_month");
  expect(nbsp(time?.value)).toBe("3 834 minutes");
  expect(nbsp(time?.note)).toBe("soit 64 heures");
  expect(nbsp(listens?.value)).toBe("1 204");
  expect(nbsp(listens?.note)).toBe("412 titres · 87 artistes");
  expect(artist?.value).toBe("JUL");
  expect(nbsp(artist?.note)).toBe("25 % de tes écoutes");
  expect(artist?.lookup).toEqual({ kind: "artist", artist: "JUL" });
  expect(artist?.href).toContain("artiste=JUL");
  expect(streak?.value).toBe("5 jours");
  expect(nbsp(streak?.note)).toBe("Record : 21 jours");
});

test("listens instead of minutes when no player reported durations; no artist on an empty top", () => {
  const band = summaryBand(
    {
      ...input,
      summary: { ...input.summary, listeningTime: { totalMs: 0, listensWithDuration: 0 } },
      artists: [],
    },
    "all_time",
  );
  expect(band).toHaveLength(2);
  expect(nbsp(band[0]?.value)).toBe("1 204");
  expect(band[0]?.label).toBe("Écoutes");
});

test("a share of the listens is capped and safe on an empty period", () => {
  expect(share(27, 100)).toBe(0.27);
  expect(share(5, 0)).toBe(0);
  expect(share(150, 100)).toBe(1);
  expect(percent(0.274)).toBe("27 %");
});
