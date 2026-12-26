import { error, redirect } from "@sveltejs/kit";
import { lostPath } from "../../../features/paths/index.ts";
import { ownerOf } from "../owner.ts";
import type { PageServerLoad } from "./$types";

/** The owner's alone, on a public profile too: anyone else signs in first. The API refuses them as well. */
export const load: PageServerLoad = async ({ locals, parent }) => {
  const owner = ownerOf(locals);
  const { viewer } = await parent();
  if (!viewer) redirect(303, `/login?redirect=${encodeURIComponent(lostPath())}`);
  if (viewer.userName !== owner) error(404);
  return { lost: await locals.api.lost.list(owner) };
};
