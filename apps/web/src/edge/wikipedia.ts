/** The opening lines of an article, in each language of the app. The text is CC BY-SA: always shown with its link. */
export interface Excerpt {
  text: string;
  url: string;
}
export type Story = Partial<Record<"fr" | "en", Excerpt>>;

const TIMEOUT_MS = 8000;
const MAX_LENGTH = 480;
const HEADERS = {
  accept: "application/json",
  "user-agent": "Apollon-Scrobbler/1.0 ( https://github.com/slaylikesanta/apollon-scrobbler )",
};

/** Whole sentences up to MAX_LENGTH; a first sentence longer than that is cut at a word. */
export function opening(text: string): string {
  const plain = text.replace(/\s+/g, " ").replace(/,\s*,/g, ",").trim();
  if (plain.length <= MAX_LENGTH) return plain;
  const cut = plain.slice(0, MAX_LENGTH);
  // An end of sentence, not an initial ("J. Cole"): at least three letters before the stop.
  const end = [...cut.matchAll(/[\p{L}\p{N})»"]{3}[.!?](?=\s+\p{Lu})/gu)].at(-1);
  return end ? cut.slice(0, end.index + end[0].length) : `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

/** One answer of a Wikimedia API: `null` for a missing page; anything else that fails throws. */
export async function wikimedia(
  url: string,
  fetcher: typeof fetch,
): Promise<Record<string, unknown> | null> {
  const res = await fetcher(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${res.status}`);
  return (await res.json()) as Record<string, unknown>;
}

/** The articles of a Wikidata item, by wiki ("frwiki"). */
export type Sitelinks = Record<string, { title?: string }>;

/** The openings of an item's articles. `null` when it has none, `undefined` = failed. */
export async function articles(
  sitelinks: Sitelinks,
  fetcher: typeof fetch,
): Promise<Story | null | undefined> {
  try {
    const story: Story = {};
    await Promise.all(
      (["fr", "en"] as const).map(async (lang) => {
        const title = sitelinks[`${lang}wiki`]?.title;
        if (!title) return;
        const name = encodeURIComponent(title.replace(/ /g, "_"));
        const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${name}`;
        const page = await wikimedia(url, fetcher);
        if (page?.type !== "standard" || typeof page.extract !== "string" || !page.extract) return;
        story[lang] = {
          text: opening(page.extract),
          url: `https://${lang}.wikipedia.org/wiki/${name}`,
        };
      }),
    );
    return story.fr || story.en ? story : null;
  } catch {
    return undefined;
  }
}

/** The article of a Wikidata item: the item was reached by links, so it is the right homonym. `undefined` = failed. */
export async function findStory(
  item: string,
  fetcher: typeof fetch,
): Promise<Story | null | undefined> {
  try {
    const query = `action=wbgetentities&format=json&props=sitelinks&sitefilter=frwiki|enwiki&ids=${item}`;
    const body = await wikimedia(`https://www.wikidata.org/w/api.php?${query}`, fetcher);
    const entities = body?.entities as Record<string, { sitelinks?: Sitelinks }> | undefined;
    return entities ? await articles(entities[item]?.sitelinks ?? {}, fetcher) : undefined;
  } catch {
    return undefined;
  }
}
