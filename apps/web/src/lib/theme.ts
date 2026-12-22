/**
 * Light, dark, or the device's own setting. The choice lives in a cookie, so the server writes it on <html>
 * and the first paint already has the right colours: no script corrects them afterwards, hence no flash.
 * "system" needs neither script nor cookie: `color-scheme: light dark` follows the device (see app.css).
 */
export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = "theme";

/** The browser's own bars (address bar, status bar) match the page background: --bg in app.css. */
const BAR = { light: "#ffffff", dark: "#000000" } as const;

export const isTheme = (value: unknown): value is Theme => THEMES.some((t) => t === value);

export function themeFromCookie(cookie: string | null): Theme {
  const value = cookie
    ? new RegExp(`(?:^|;\\s*)${THEME_COOKIE}=([a-z]+)`).exec(cookie)?.[1]
    : undefined;
  return isTheme(value) ? value : "system";
}

/** The bar's colour on a light and on a dark device: the same one for both when the theme is chosen. */
export const barColors = (theme: Theme) =>
  theme === "system"
    ? { light: BAR.light, dark: BAR.dark }
    : { light: BAR[theme], dark: BAR[theme] };

/** The browser's canvas before the stylesheet arrives (<meta name="color-scheme">). */
export const colorScheme = (theme: Theme) => (theme === "system" ? "light dark" : theme);

/** Fills app.html's %theme…% placeholders. */
export function renderTheme(html: string, theme: Theme): string {
  const bar = barColors(theme);
  return html
    .replace("%theme%", theme)
    .replace("%theme.scheme%", colorScheme(theme))
    .replace("%theme.bar.light%", bar.light)
    .replace("%theme.bar.dark%", bar.dark);
}

/** The other of light and dark. Going back to the device's own setting follows it again, rather than freezing it. */
export function flipped(theme: Theme, deviceIsDark: boolean): Theme {
  const device = deviceIsDark ? "dark" : "light";
  if (theme !== "system" && theme !== device) return "system";
  return deviceIsDark ? "light" : "dark";
}

/** In the browser: switches at once, without a reload, and remembers the choice for a year. */
export function applyTheme(theme: Theme): void {
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute("content", colorScheme(theme));
  const bar = barColors(theme);
  for (const device of ["light", "dark"] as const)
    document
      .querySelector(`meta[name="theme-color"][media*="${device}"]`)
      ?.setAttribute("content", bar[device]);
}
