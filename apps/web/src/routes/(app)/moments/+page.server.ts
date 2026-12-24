import { redirect } from "@sveltejs/kit";
import { explorerPath } from "../../../features/paths/index.ts";
import { ownerOf } from "../owner.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals, url }) => {
  const artist = url.searchParams.get("artist")?.trim();
  // Moments are an artist's: without one, the explorer.
  if (!artist) redirect(303, explorerPath());
  const id = Number(url.searchParams.get("moment"));
  return {
    moments: await locals.api.moments.list(ownerOf(locals), artist),
    chosen: Number.isInteger(id) && id > 0 ? id : undefined,
  };
};
