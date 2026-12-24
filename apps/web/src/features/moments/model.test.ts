import { expect, test } from "vite-plus/test";
import type { ArtistMoment } from "../../api/index.ts";
import { chosenMoment, momentTabs } from "./model.ts";

const at = (iso: string) => Date.parse(iso) / 1000;
const moment = (id: number, iso: string): ArtistMoment => ({
  id,
  artist: "Air",
  capturedAt: at(iso),
  photo: null,
  listenCount: 10,
  trackCount: 3,
  firstListenedAt: null,
  firstTrack: null,
  lastListenedAt: null,
  lastTrack: null,
  topTracks: [],
});
// Newest first, as the API lists them.
const moments = [
  moment(3, "2026-12-24T18:00:00Z"),
  moment(2, "2026-12-24T09:00:00Z"),
  moment(1, "2026-03-02T12:00:00Z"),
];

test("the page shows the moment asked for, else the newest", () => {
  expect(chosenMoment(moments, 2)?.id).toBe(2);
  expect(chosenMoment(moments)?.id).toBe(3);
  expect(chosenMoment(moments, 99)?.id).toBe(3);
  expect(chosenMoment([], 1)).toBeNull();
});

test("one tab per moment; two of the same day say their time", () => {
  const tabs = momentTabs(moments, moments[1]!, "Air");
  expect(tabs.map((t) => t.current)).toEqual([false, true, false]);
  expect(tabs.map((t) => t.href)).toEqual([
    "/moments?artist=Air&moment=3",
    "/moments?artist=Air&moment=2",
    "/moments?artist=Air&moment=1",
  ]);
  expect(tabs[0]!.label).not.toBe(tabs[1]!.label);
  expect(tabs[0]!.label).toContain("19:00");
  expect(tabs[2]!.label).toBe("2 mars 2026");
});
