import { expect, test } from "vite-plus/test";
import { topItems } from "./items.ts";

const top = { artist: "Air", album: "Moon Safari", track: "Talisman", listenCount: 3 };

test("each ranking links to its own kind of page, in the period shown", () => {
  expect(topItems("artistes", [top], "this_year")[0]).toMatchObject({
    title: "Air",
    href: "/explorer?periode=this_year&artiste=Air",
  });
  expect(topItems("albums", [top], "this_year")[0]).toMatchObject({
    title: "Moon Safari",
    subtitle: "Air",
    href: "/explorer?periode=this_year&artiste=Air&album=Moon%20Safari",
  });
});

test("each figure is measured against the first", () => {
  const items = topItems("artistes", [{ ...top, listenCount: 12 }, top], "this_year");
  expect(items.map((i) => i.bar)).toEqual(["100%", "25%"]);
});

test("a track leads to its all-time page, and has no album link without an album", () => {
  const [item] = topItems("titres", [{ ...top, album: null }], "this_month");
  expect(item).toMatchObject({
    title: "Talisman",
    detail: "3",
    href: "/explorer?periode=all_time&artiste=Air&titre=Talisman",
  });
  expect(item?.extraHref).toBeUndefined();
});
