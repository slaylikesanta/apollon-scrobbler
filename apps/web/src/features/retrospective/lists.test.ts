import { describe, expect, test } from "vite-plus/test";
import { listItems, listLead } from "./lists.ts";

const nbsp = (s: string | undefined) => s?.replace(/[\u202f\u00a0]/g, " ");

describe("the full lists of a year", () => {
  test("artists link to their page, in the list's period", () => {
    const [timed, plain] = listItems(
      [
        { artistName: "JUL", listenCount: 1200, listeningTimeMs: 3_600_000 },
        { artistName: "SCH", listenCount: 3, listeningTimeMs: 0 },
      ],
      "all_time",
    );
    // Ranked by time: the time is the figure at the end, the listens go under the title.
    expect(timed).toMatchObject({
      title: "JUL",
      detail: "60 minutes",
      href: "/explore?period=all_time&artist=JUL",
      lookup: { kind: "artist", artist: "JUL" },
    });
    expect(nbsp(timed?.extra)).toBe("1 200 écoutes");
    expect(nbsp(plain?.extra)).toBe("3 écoutes");
    // No duration anywhere: the listens are the figure, and nothing goes under the title.
    const [counted] = listItems([{ artistName: "SCH", listenCount: 3 }], "all_time");
    expect(counted).toMatchObject({ detail: "3 écoutes", extra: "" });
  });

  test("tracks and albums name their artist; a discovery carries its date", () => {
    const [track, album] = listItems(
      [
        {
          artistName: "Air",
          trackName: "Alpha Beta Gaga",
          releaseName: "Talkie Walkie",
          listenCount: 2,
          firstListenedAt: Date.UTC(2018, 2, 4, 12) / 1000,
        },
        { artistName: "Air", trackName: null, releaseName: "Moon Safari", listenCount: 5 },
      ],
      "this_year",
    );
    expect(track).toMatchObject({ title: "Alpha Beta Gaga", subtitle: "Air" });
    expect(track?.href).toContain("track=Alpha%20Beta%20Gaga");
    expect(track?.href).toContain("period=this_year");
    expect(track?.extra).toContain("2018");
    expect(album).toMatchObject({ title: "Moon Safari", subtitle: "Air", extra: "" });
    expect(album?.href).toContain("album=Moon%20Safari");
  });

  test("the lead says what orders the list", () => {
    const page = { total: 84, year: 2018, items: [{ artistName: "Air", listenCount: 2 }] };
    expect(listLead(page)).toBe("84 en 2018, du plus au moins écouté.");
    const timed = { ...page, items: [{ artistName: "Air", listenCount: 2, listeningTimeMs: 9 }] };
    expect(listLead(timed)).toBe("84 en 2018, par temps d'écoute.");
  });
});
