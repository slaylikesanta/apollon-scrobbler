import { redirect } from "@sveltejs/kit";
import { lostPath } from "../../../features/paths/index.ts";
import type { PageServerLoad } from "./$types";

/** Only the owner decides about their artists: anyone else signs in first. */
export const load: PageServerLoad = async ({ locals, parent }) => {
  const { viewer } = await parent();
  if (!viewer) redirect(303, `/connexion?redirect=${encodeURIComponent(lostPath())}`);
  return { lost: await locals.api.lost.list() };
};
