import { error } from "@sveltejs/kit";
import { isYearListSlug, YEAR_LIST_SLUGS } from "../../../../../features/paths/index.ts";
import { LIST_PAGE } from "../../../../../features/retrospective/lists.ts";
import { parseYear } from "../../../../../features/retrospective/model.ts";
import { localYear } from "../../../../../lib/timezone.ts";
import { ownerOf } from "../../../owner.ts";
import type { PageServerLoad } from "./$types";

/** The first rows of one of the year's lists; the page asks for the next ones as it scrolls. */
export const load: PageServerLoad = async ({ locals, params }) => {
  const { list } = params;
  const year = parseYear(params.year, localYear(locals.utcOffset));
  // An address that names no such year or list, rather than another year's list under it.
  if (!isYearListSlug(list) || String(year) !== params.year) error(404);
  const { utcOffset } = locals;
  const first = await locals.api.stats.yearList(ownerOf(locals), YEAR_LIST_SLUGS[list], {
    year,
    utcOffset,
    limit: LIST_PAGE,
  });
  return { list, first, utcOffset };
};
