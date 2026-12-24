import { ownerOf } from "../owner.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url }) => {
  const q = (url.searchParams.get("q") ?? "").trim();
  const results = q ? await locals.api.favourites.search(ownerOf(locals), { q, limit: 12 }) : null;
  return { q, results };
};
