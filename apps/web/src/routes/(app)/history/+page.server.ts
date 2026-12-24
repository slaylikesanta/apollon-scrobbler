import { loadFavourites } from "../../../features/favourites/index.ts";
import { PAGE_SIZE, parseHistorySearch } from "../../../features/listens/pages.ts";
import { ownerOf } from "../owner.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url }) => {
  const owner = ownerOf(locals);
  const { avant } = parseHistorySearch(Object.fromEntries(url.searchParams));
  const [first, favourites] = await Promise.all([
    locals.api.listens.list(owner, { before: avant, limit: PAGE_SIZE }),
    loadFavourites(locals.api, owner),
  ]);
  return { first, loved: favourites.loved };
};
