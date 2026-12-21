import { loadExplorer, parseExplorerSearch } from "../../../features/explorer/index.ts";
import { ownerOf } from "../owner.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url }) => {
  const search = parseExplorerSearch(Object.fromEntries(url.searchParams));
  return { explorer: await loadExplorer(locals.api, ownerOf(locals), search, locals.utcOffset) };
};
