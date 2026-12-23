import { expect, test } from "vite-plus/test";
import { statementText } from "../../ui/kit/statement.ts";
import { homeFigures, homeStatement, percent, share } from "./model.ts";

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

test("the statement: the period, minutes and listens, then the leading artist as a link with their share", () => {
  const sentence = homeStatement(input, "this_month");
  expect(nbsp(statementText(sentence))).toBe(
    "Ce mois-ci, tu as écouté 3 834 minutes de musique en 1 204 écoutes. JUL en tête, avec 25 % de tes écoutes.",
  );
  expect(sentence).toContain("artiste=JUL");
});

test("listens alone when no player reported durations; no artist on an empty top", () => {
  const sentence = homeStatement(
    {
      ...input,
      summary: { ...input.summary, listeningTime: { totalMs: 0, listensWithDuration: 0 } },
      artists: [],
    },
    "this_year",
  );
  expect(nbsp(statementText(sentence))).toBe("Cette année, tu comptes 1 204 écoutes.");
});

test("the figures: tracks, artists, the streak with the record", () => {
  const [tracks, artists, streak] = homeFigures(input);
  expect(tracks?.value).toBe("412");
  expect(artists?.value).toBe("87");
  expect(streak?.value).toBe("5 jours");
  expect(nbsp(streak?.note)).toBe("Record : 21 jours");
});

test("a share of the listens is capped and safe on an empty period", () => {
  expect(share(27, 100)).toBe(0.27);
  expect(share(5, 0)).toBe(0);
  expect(share(150, 100)).toBe(1);
  expect(percent(0.274)).toBe("27 %");
});
