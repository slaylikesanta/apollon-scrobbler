/**
 * An artist on Wikidata, found by the Deezer id the item carries (P2722): one link, so never a homonym, and names in
 * both languages of the app. Quick, where MusicBrainz is often busy; it seldom lists a group's members.
 */
import type { ArtistSheet, Localized } from "./artist-sheet.ts";
import type { Sleep } from "./remembered.ts";
import { articles, type Sitelinks, wikimedia } from "./wikipedia.ts";

const API = "https://www.wikidata.org/w/api.php?format=json&action=";
const RETRY_MS = 1000;
const MAX_GENRES = 3;

/** What a claim is about, by Wikidata's property. */
const P = {
  deezer: "P2722",
  is: "P31",
  born: "P569",
  bornIn: "P19",
  died: "P570",
  citizenOf: "P27",
  founded: "P571",
  formedIn: "P740",
  activeFrom: "P2031",
  dissolved: "P576",
  activeUntil: "P2032",
  countryOfOrigin: "P495",
  genre: "P136",
  hasPart: "P527",
  memberOf: "P463",
  endTime: "P582",
  reasonPreferred: "P7452",
} as const;
const HUMAN = "Q5";

interface Claim {
  rank?: string;
  mainsnak?: { datavalue?: { value?: unknown } };
  qualifiers?: Record<string, unknown>;
}
interface Entity {
  claims?: Record<string, Claim[]>;
  sitelinks?: Sitelinks;
  labels?: Record<string, { value?: string }>;
}

/** The claims that hold, the preferred ones first. */
const claimsOf = (e: Entity, property: string) =>
  (e.claims?.[property] ?? [])
    .filter((c) => c.rank !== "deprecated")
    .sort((a, b) => Number(b.rank === "preferred") - Number(a.rank === "preferred"));

const itemOf = (c: Claim | undefined) =>
  (c?.mainsnak?.datavalue?.value as { id?: string } | undefined)?.id;
const itemsOf = (claims: Claim[]) => [...new Set(claims.flatMap((c) => itemOf(c) ?? []))];

/** "+1990-01-14T00:00:00Z", known to the day (11), the month (10) or the year (9): "1990-01-14", "1990-01", "1990". */
function dateOf(claims: Claim[]): string | null {
  const v = claims[0]?.mainsnak?.datavalue?.value as
    | { time?: string; precision?: number }
    | undefined;
  const date = /^\+(\d{4}-\d{2}-\d{2})T/.exec(v?.time ?? "")?.[1];
  const length = { 9: 4, 10: 7, 11: 10 }[v?.precision ?? 0];
  return date && length ? date.slice(0, length) : null;
}

/** The town: a claim preferred for being the most precise is the hospital. */
const placeOf = (claims: Claim[]) =>
  itemOf(claims.find((c) => !c.qualifiers?.[P.reasonPreferred]) ?? claims[0]);

async function wikidata(query: string, fetcher: typeof fetch, sleep: Sleep) {
  for (let attempt = 0; ; attempt++) {
    try {
      const body = await wikimedia(API + query, fetcher);
      // Over quota, it answers 200 with an error.
      if (body && !body.error) return body;
    } catch {
      // Asked once more below.
    }
    if (attempt > 0) return undefined;
    await sleep(RETRY_MS);
  }
}

/** The sheet, `null` when no item (or several) carries this Deezer id, `undefined` when Wikidata could not answer. */
export async function findOnWikidata(
  deezerId: number,
  fetcher: typeof fetch,
  sleep: Sleep,
): Promise<ArtistSheet | null | undefined> {
  const search = encodeURIComponent(`haswbstatement:${P.deezer}=${deezerId}`);
  const found = await wikidata(`query&list=search&srsearch=${search}`, fetcher, sleep);
  const hits = (found?.query as { search?: { title?: string }[] } | undefined)?.search;
  if (!hits) return undefined;
  const id = hits[0]?.title;
  if (hits.length !== 1 || !id) return null;

  const body = await wikidata(
    `wbgetentities&props=claims|sitelinks&sitefilter=frwiki|enwiki&ids=${id}`,
    fetcher,
    sleep,
  );
  const e = (body?.entities as Record<string, Entity> | undefined)?.[id];
  if (!e) return undefined;

  const claims = (property: string) => claimsOf(e, property);
  const person = itemsOf(claims(P.is)).includes(HUMAN);
  const country = itemOf(claims(person ? P.citizenOf : P.countryOfOrigin)[0]);
  const from = placeOf(claims(person ? P.bornIn : P.formedIn));
  const genres = itemsOf(claims(P.genre)).slice(0, MAX_GENRES);
  const bands = claims(person ? P.memberOf : P.hasPart);
  const wanted = [...new Set([country, from, ...genres, ...itemsOf(bands)])]
    .filter((x) => x !== undefined)
    .slice(0, 50);
  const [named, story] = await Promise.all([
    wanted.length > 0
      ? wikidata(
          `wbgetentities&props=labels&languages=fr|en|mul&ids=${wanted.join("|")}`,
          fetcher,
          sleep,
        )
      : { entities: {} },
    articles(e.sitelinks ?? {}, fetcher),
  ]);
  if (!named || story === undefined) return undefined;
  const nameOf = (item: string | undefined): Localized | null => {
    const labels = (named.entities as Record<string, Entity>)[item ?? ""]?.labels;
    const fr = labels?.fr?.value ?? labels?.mul?.value ?? labels?.en?.value;
    const en = labels?.en?.value ?? labels?.mul?.value ?? fr;
    return fr && en ? { fr, en } : null;
  };
  const members = new Map<string, boolean>();
  for (const c of bands) {
    const name = nameOf(itemOf(c))?.fr;
    if (name) members.set(name, (members.get(name) ?? false) || !c.qualifiers?.[P.endTime]);
  }
  return {
    deezerId,
    kind: person ? "person" : "group",
    country: nameOf(country),
    from: nameOf(from),
    begin: person
      ? dateOf(claims(P.born))
      : dateOf([...claims(P.founded), ...claims(P.activeFrom)]),
    end: person
      ? dateOf(claims(P.died))
      : dateOf([...claims(P.dissolved), ...claims(P.activeUntil)]),
    genres: genres.flatMap((g) => nameOf(g) ?? []),
    members: [...members]
      .map(([name, present]) => ({ name, present }))
      .sort((a, b) => Number(b.present) - Number(a.present)),
    story,
  };
}
