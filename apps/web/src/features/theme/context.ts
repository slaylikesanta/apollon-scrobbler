import { getContext, setContext } from "svelte";
import type { Theme } from "../../lib/theme.ts";
import { m } from "../../paraglide/messages.js";

/** The theme on screen, shared by every control that shows or changes it (top bar, phone menu, settings, sign-in). */
export interface ThemeState {
  readonly current: Theme;
  choose(theme: Theme): void;
  /** From light to dark, or back. */
  flip(): void;
}

const KEY = Symbol("theme");

/** Called once, by the root layout. */
export const provideTheme = (state: ThemeState) => setContext(KEY, state);
export const useTheme = () => getContext<ThemeState>(KEY);

const NAMES = { system: m.theme_system, light: m.theme_light, dark: m.theme_dark };
export const themeName = (theme: Theme) => NAMES[theme]();
