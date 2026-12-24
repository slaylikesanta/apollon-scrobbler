/**
 * Every address of the app, as plain hrefs. A personal instance shows one profile, so no address names a user.
 * The screens build links only from here, so a route's name or its query parameters change in one place.
 */
import { splitArtistCredit } from "@scrobbler/core";
import type { ExplorerPeriod, Period, View } from "../explorer/model.ts";
import { DEFAULT_PERIOD, DEFAULT_VIEW } from "../explorer/model.ts";

const enc = encodeURIComponent;

function withQuery(path: string, query: Record<string, string | number | undefined>): string {
  const q = Object.entries(query)
    .filter((e): e is [string, string | number] => e[1] !== undefined && e[1] !== "")
    .map(([k, v]) => `${k}=${enc(String(v))}`)
    .join("&");
  return q ? `${path}?${q}` : path;
}

export const homePath = (period?: Period) =>
  withQuery("/", { period: period === DEFAULT_PERIOD ? undefined : period });

export interface ExplorerTarget {
  periode?: ExplorerPeriod;
  /** What is ranked, before an artist is chosen. */
  vue?: View;
  artiste?: string;
  album?: string;
  titre?: string;
}

/**
 * The artist an explorer page is about: a joint credit ("Taylor Swift, Hayley Williams") is its first artist's,
 * whose pages include the joint credits naming them.
 */
export const pageArtist = (credit: string) => splitArtistCredit(credit)[0] ?? credit;

/** The explorer at one step: a period, then an artist, then an album or a track of that artist. */
export const explorerPath = (t: ExplorerTarget = {}) =>
  withQuery("/explore", {
    period: t.periode === DEFAULT_PERIOD ? undefined : t.periode,
    view: t.artiste || t.vue === DEFAULT_VIEW ? undefined : t.vue,
    artist: t.artiste === undefined ? undefined : pageArtist(t.artiste),
    album: t.artiste ? t.album : undefined,
    track: t.artiste ? t.titre : undefined,
  });

export const retrospectivePath = (year?: number) => withQuery("/retrospective", { year });

/** The full lists of a year's retrospective, by their name in the address. */
export const YEAR_LIST_SLUGS = {
  artists: "artists",
  tracks: "recordings",
  albums: "releases",
  "new-artists": "new-artists",
  "new-tracks": "new-recordings",
} as const;
export type YearListSlug = keyof typeof YEAR_LIST_SLUGS;

export const isYearListSlug = (s: string): s is YearListSlug => Object.hasOwn(YEAR_LIST_SLUGS, s);

export const yearListPath = (year: number, list: YearListSlug) => `/retrospective/${year}/${list}`;

export const historyPath = (before?: number) => withQuery("/history", { before });
/** Every artist lost sight of; the home shows the first one. */
export const lostPath = () => "/lost";
/** An artist's frozen moments: the newest, or the one named. */
export const momentsPath = (artist: string, moment?: number) =>
  withQuery("/moments", { artist, moment });
export const favouritesPath = () => "/favourites";
export const searchPath = (q?: string) => withQuery("/search", { q });
export const settingsPath = (section?: string) => (section ? `/settings#${section}` : "/settings");

/** The names the addresses had in French, and the ones they have now. */
const FORMER_SECTIONS: Record<string, string> = {
  historique: "history",
  favoris: "favourites",
  recherche: "search",
  "perdus-de-vue": "lost",
  reglages: "settings",
  explorer: "explore",
  connexion: "login",
  inscription: "signup",
  autoriser: "consent",
};
const FORMER_KEYS: Record<string, string> = {
  periode: "period",
  vue: "view",
  artiste: "artist",
  titre: "track",
  annee: "year",
  avant: "before",
  cree: "created",
};
const FORMER_NAMES: Record<string, string> = {
  artistes: "artists",
  titres: "tracks",
  "nouveaux-artistes": "new-artists",
  "nouveaux-titres": "new-tracks",
};

/**
 * The address a former French one became ("/historique?avant=5" is "/history?before=5"), so old links and
 * bookmarks keep working; null when the address has nothing French in it.
 */
export function formerPath(pathname: string, search: URLSearchParams): string | null {
  const parts = pathname.split("/");
  let changed = false;
  const rename = (i: number, names: Record<string, string>) => {
    const to = Object.hasOwn(names, parts[i] ?? "") ? names[parts[i]!] : undefined;
    if (to === undefined) return;
    parts[i] = to;
    changed = true;
  };
  rename(1, FORMER_SECTIONS);
  // /retrospective/2025/titres
  if (parts[1] === "retrospective") rename(3, FORMER_NAMES);
  const query = new URLSearchParams();
  for (const [key, value] of search) {
    const to = Object.hasOwn(FORMER_KEYS, key) ? FORMER_KEYS[key]! : key;
    const named =
      to === "view" && Object.hasOwn(FORMER_NAMES, value) ? FORMER_NAMES[value]! : value;
    if (to !== key || named !== value) changed = true;
    query.append(to, named);
  }
  if (!changed) return null;
  const q = query.toString();
  return q ? `${parts.join("/")}?${q}` : parts.join("/");
}

/**
 * Addresses of the multi-profile app (/u/<name>/…) mapped to the single-profile ones, so old links and
 * bookmarks still land somewhere sensible.
 */
export function legacyPath(rest: string, search: URLSearchParams): string {
  const [section = "", ...parts] = rest.split("/").filter(Boolean).slice(1).map(decodeURIComponent);
  const same = (path: string) =>
    formerPath(path, search) ?? (search.size ? `${path}?${search}` : path);
  switch (section) {
    case "":
      return same("/");
    case "explorer":
    case "retrospective":
    case "historique":
    case "favoris":
    case "recherche":
      return same(`/${section}`);
    case "coups-de-coeur":
    case "obsessions":
      return favouritesPath();
    case "artistes":
      return explorerPath({ periode: "all_time", artiste: parts[0] });
    case "albums":
      return explorerPath({ periode: "all_time", artiste: parts[0], album: parts[1] });
    case "titres":
      return explorerPath({ periode: "all_time", artiste: parts[0], titre: parts[1] });
    default:
      return explorerPath();
  }
}
