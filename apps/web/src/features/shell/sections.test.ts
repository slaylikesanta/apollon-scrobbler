import { expect, test } from "vite-plus/test";
import { sectionOf } from "./sections.ts";

test("every screen maps to its section", () => {
  expect(sectionOf("/")).toBe("home");
  expect(sectionOf("/explorer")).toBe("explorer");
  expect(sectionOf("/retrospective")).toBe("retrospective");
  expect(sectionOf("/historique")).toBe("history");
  expect(sectionOf("/perdus-de-vue")).toBe("lost");
  expect(sectionOf("/reglages")).toBe("settings");
  expect(sectionOf("/connexion")).toBeNull();
  expect(sectionOf("/explorerx")).toBeNull();
});
