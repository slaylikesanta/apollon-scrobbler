import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test } from "vite-plus/test";
import {
  applyTheme,
  flipped,
  renderTheme,
  THEME_COOKIE,
  themeFromCookie,
  THEMES,
} from "./theme.ts";

const page = readFileSync("src/app.html", "utf8");

afterEach(() => {
  document.cookie = `${THEME_COOKIE}=; path=/; max-age=0`;
  document.head.innerHTML = "";
  delete document.documentElement.dataset.theme;
});

describe("themeFromCookie", () => {
  test("follows the device until a theme is chosen", () => {
    expect(themeFromCookie(null)).toBe("system");
    expect(themeFromCookie("utc_offset=60")).toBe("system");
  });
  test("reads the choice among other cookies", () => {
    expect(themeFromCookie("utc_offset=60; theme=light; a=b")).toBe("light");
    expect(themeFromCookie("theme=dark")).toBe("dark");
  });
  test("ignores another cookie's name and unknown values", () => {
    expect(themeFromCookie("mytheme=light")).toBe("system");
    expect(themeFromCookie('theme="><script>')).toBe("system");
    expect(themeFromCookie("theme=pink")).toBe("system");
  });
});

describe("renderTheme", () => {
  test("leaves no placeholder in the page, whatever the theme", () => {
    for (const theme of THEMES) expect(renderTheme(page, theme)).not.toContain("%theme");
  });
  test("a chosen theme is on <html> and colours the bars the same on every device", () => {
    const html = renderTheme(page, "light");
    expect(html).toContain('data-theme="light"');
    expect(html).toContain('name="color-scheme" content="light"');
    expect(html).not.toContain('content="#000000"');
  });
  test("the device's setting gives one bar colour for each", () => {
    const html = renderTheme(page, "system");
    expect(html).toContain('content="light dark"');
    expect(html).toContain('content="#ffffff"');
    expect(html).toContain('content="#000000"');
  });
});

describe("flipped", () => {
  test("goes to the other look, whatever was chosen", () => {
    const looks = (theme: string, dark: boolean) =>
      theme === "system" ? (dark ? "dark" : "light") : theme;
    for (const dark of [true, false])
      for (const theme of THEMES)
        expect(looks(flipped(theme, dark), dark)).not.toBe(looks(theme, dark));
  });
  test("two clicks follow the device again", () => {
    expect(flipped(flipped("system", true), true)).toBe("system");
    expect(flipped(flipped("system", false), false)).toBe("system");
  });
});

describe("applyTheme", () => {
  test("switches the page, its bars and the cookie the server reads", () => {
    document.head.innerHTML = /<meta name="color-scheme"[\s\S]*?(?=<meta property="csp)/.exec(
      renderTheme(page, "system"),
    )![0];
    applyTheme("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(themeFromCookie(document.cookie)).toBe("light");
    const colours = [...document.querySelectorAll('meta[name="theme-color"]')].map((m) =>
      m.getAttribute("content"),
    );
    expect(colours).toEqual(["#ffffff", "#ffffff"]);
    applyTheme("system");
    expect(themeFromCookie(document.cookie)).toBe("system");
    expect(document.querySelector('meta[name="color-scheme"]')?.getAttribute("content")).toBe(
      "light dark",
    );
  });
});
