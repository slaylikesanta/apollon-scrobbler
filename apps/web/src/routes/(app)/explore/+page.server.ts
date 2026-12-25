import { redirect } from "@sveltejs/kit";
import { loadExplorer, parseExplorerSearch } from "../../../features/explorer/index.ts";
import { pageArtist } from "../../../features/paths/index.ts";
import { ownerOf } from "../owner.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url }) => {
  // An old link to a joint credit's page lands on its first artist's, which includes it.
  const artist = url.searchParams.get("artist");
  if (artist && pageArtist(artist) !== artist) {
    const to = new URL(url);
    to.searchParams.set("artist", pageArtist(artist));
    redirect(301, `${to.pathname}${to.search}`);
  }
  const search = parseExplorerSearch(Object.fromEntries(url.searchParams));
  return {
    explorer: await loadExplorer(
      locals.api,
      ownerOf(locals),
      search,
      locals.utcOffset,
      locals.albumSheet,
    ),
  };
};
