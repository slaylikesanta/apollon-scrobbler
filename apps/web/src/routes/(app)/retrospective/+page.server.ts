import { parseYear } from "../../../features/retrospective/model.ts";
import { ownerOf } from "../owner.ts";
import type { PageServerLoad } from "./$types";

/** The year in review: one request (the API caches it per year). */
export const load: PageServerLoad = async ({ locals, url }) => {
  const now = new Date(Date.now() + locals.utcOffset * 60_000);
  const thisYear = now.getUTCFullYear();
  const year = parseYear(url.searchParams.get("annee"), thisYear);
  const wrapped = await locals.api.stats.wrapped(ownerOf(locals), {
    year,
    utcOffset: locals.utcOffset,
  });
  return { wrapped, thisYear };
};
