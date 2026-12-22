import { parseYear } from "../retrospective/model.ts";

/** Which section of the app an address belongs to, for the navigation's current item. */
export type Section =
  | "home"
  | "explorer"
  | "retrospective"
  | "history"
  | "favourites"
  | "search"
  | "settings";

const BY_PREFIX: [string, Section][] = [
  ["/explorer", "explorer"],
  ["/retrospective", "retrospective"],
  ["/historique", "history"],
  ["/favoris", "favourites"],
  ["/recherche", "search"],
  ["/reglages", "settings"],
];

export function sectionOf(pathname: string): Section | null {
  if (pathname === "/") return "home";
  for (const [prefix, section] of BY_PREFIX)
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return section;
  return null;
}

/** The year a retrospective address shows (`?annee=2018`, `/retrospective/2018/artistes`), this year without one. */
export function yearShown(
  url: { pathname: string; searchParams: Pick<URLSearchParams, "get"> },
  thisYear: number,
) {
  if (sectionOf(url.pathname) !== "retrospective") return null;
  const inPath = /^\/retrospective\/(\d{4})(?:\/|$)/.exec(url.pathname)?.[1];
  return parseYear(inPath ?? url.searchParams.get("annee"), thisYear);
}
