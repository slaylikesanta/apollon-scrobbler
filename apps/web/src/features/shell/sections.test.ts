import { expect, test } from "vite-plus/test";
import { sectionOf } from "./sections.ts";

test("every screen maps to its section", () => {
  expect(sectionOf("/")).toBe("home");
  expect(sectionOf("/explore")).toBe("explorer");
  expect(sectionOf("/retrospective")).toBe("retrospective");
  expect(sectionOf("/history")).toBe("history");
  expect(sectionOf("/lost")).toBe("lost");
  expect(sectionOf("/settings")).toBe("settings");
  expect(sectionOf("/login")).toBeNull();
  expect(sectionOf("/explorex")).toBeNull();
});
