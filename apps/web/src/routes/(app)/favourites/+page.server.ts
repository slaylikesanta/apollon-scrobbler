import { loadFavourites } from "../../../features/favourites/index.ts";
import { ownerOf } from "../owner.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
  const owner = ownerOf(locals);
  const [favourites, history] = await Promise.all([
    loadFavourites(locals.api, owner),
    locals.api.favourites.obsessions(owner, { limit: 30 }),
  ]);
  return { favourites, past: history.items };
};
