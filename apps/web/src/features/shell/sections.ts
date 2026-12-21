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
