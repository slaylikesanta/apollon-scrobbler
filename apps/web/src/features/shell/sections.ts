import type { IconName } from "../../ui/kit/index.ts";

/** Which section of the app an address belongs to, for the navigation's current item. */
export type Section =
  | "home"
  | "explorer"
  | "retrospective"
  | "history"
  | "favourites"
  | "lost"
  | "search"
  | "settings";

/** A link of the navigation, in the rail and in the bar. */
export interface NavLink {
  section: Section;
  href: string;
  label: string;
  /** The label where the rail and the bar have less room than it takes. */
  short?: string;
  icon: IconName;
}

const BY_PREFIX: [string, Section][] = [
  ["/explore", "explorer"],
  ["/retrospective", "retrospective"],
  ["/history", "history"],
  ["/favourites", "favourites"],
  ["/lost", "lost"],
  ["/search", "search"],
  ["/settings", "settings"],
];

export function sectionOf(pathname: string): Section | null {
  if (pathname === "/") return "home";
  for (const [prefix, section] of BY_PREFIX)
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return section;
  return null;
}

/** How and why Apollon was made, on the owner's portfolio. */
export const ARTICLE_URL = "https://dereje.cc/labs/apollon";
