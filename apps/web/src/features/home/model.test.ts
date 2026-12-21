import { expect, test } from "vite-plus/test";
import { headline, percent, periodPhrase, recap, share } from "./model.ts";

const nbsp = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");

test("minutes first, listens when no duration is known", () => {
  expect(
    nbsp(
      headline({
        listenCount: 10,
        listeningTime: { totalMs: 230_040_000, listensWithDuration: 10 },
      }),
    ),
  ).toBe("3 834 minutes");
  expect(
    nbsp(headline({ listenCount: 1204, listeningTime: { totalMs: 0, listensWithDuration: 0 } })),
  ).toBe("1 204 écoutes");
});

test("the period ends the sentence", () => {
  expect(periodPhrase("this_month")).toBe("ce mois-ci");
  expect(periodPhrase("all_time")).toBe("depuis le début");
});

test("the recap line", () => {
  expect(nbsp(recap({ listenCount: 1204, artistCount: 210, recordingCount: 543 }))).toBe(
    "1 204 écoutes · 210 artistes · 543 titres",
  );
});

test("a share of the listens is capped and safe on an empty period", () => {
  expect(share(27, 100)).toBe(0.27);
  expect(share(5, 0)).toBe(0);
  expect(share(150, 100)).toBe(1);
  expect(percent(0.274)).toBe("27 %");
});
