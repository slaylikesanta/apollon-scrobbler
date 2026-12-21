import type { Api, Favourite } from "../../api/index.ts";

/** How many loved tracks are read to mark hearts: the newest 100, one request. */
const MAX_LOVED = 100;

export interface FavouritesData {
  loved: Favourite[];
  total: number;
  obsession: Favourite | null;
}

const NONE: FavouritesData = { loved: [], total: 0, obsession: null };

/** Never fails the page: without favourites (older API, network), hearts are simply not shown. */
export async function loadFavourites(api: Api, userName: string): Promise<FavouritesData> {
  try {
    return await readFavourites(api, userName);
  } catch {
    return NONE;
  }
}

async function readFavourites(api: Api, userName: string): Promise<FavouritesData> {
  const [first, obsession] = await Promise.all([
    api.favourites.loved(userName, { limit: 100 }),
    api.favourites.obsession(userName),
  ]);
  const loved = [...first.items];
  while (loved.length < Math.min(first.total, MAX_LOVED)) {
    const page = await api.favourites.loved(userName, { limit: 100, offset: loved.length });
    if (page.items.length === 0) break;
    loved.push(...page.items);
  }
  return { loved, total: first.total, obsession: obsession.obsession };
}
