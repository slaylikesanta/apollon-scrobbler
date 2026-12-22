import { expect, test } from "vite-plus/test";
import { sectionOf, yearShown } from "./sections.ts";

test("every screen maps to its section", () => {
  expect(sectionOf("/")).toBe("home");
  expect(sectionOf("/explorer")).toBe("explorer");
  expect(sectionOf("/retrospective")).toBe("retrospective");
  expect(sectionOf("/historique")).toBe("history");
  expect(sectionOf("/reglages")).toBe("settings");
  expect(sectionOf("/connexion")).toBeNull();
  expect(sectionOf("/explorerx")).toBeNull();
});

test("the year a retrospective address shows, for the sidebar", () => {
  const shown = (path: string) => yearShown(new URL(path, "https://x.test"), 2026);
  expect(shown("/retrospective")).toBe(2026);
  expect(shown("/retrospective?annee=2018")).toBe(2018);
  expect(shown("/retrospective/2019/nouveaux-artistes")).toBe(2019);
  expect(shown("/explorer?annee=2018")).toBeNull();
});
