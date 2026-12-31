import { expect, test } from "vite-plus/test";
import { topItems } from "./items.ts";

const top = { artist: "Air", album: "Moon Safari", track: "Talisman", listenCount: 3 };

test("each ranking links to its own kind of page, in the period shown", () => {
  expect(topItems("artists", [top], "this_year")[0]).toMatchObject({
    title: "Air",
    href: "/explore?period=this_year&artist=Air",
  });
  expect(topItems("albums", [top], "this_year")[0]).toMatchObject({
    title: "Moon Safari",
    subtitle: "Air",
    href: "/explore?period=this_year&artist=Air&album=Moon%20Safari",
  });
});

test("a track leads to its page in the period shown, and has no album link without an album", () => {
  const [item] = topItems("tracks", [{ ...top, album: null }], "this_year");
  expect(item).toMatchObject({
    title: "Talisman",
    detail: "3 écoutes",
    href: "/explore?period=this_year&artist=Air&track=Talisman",
  });
  expect(item?.extraHref).toBeUndefined();
});
