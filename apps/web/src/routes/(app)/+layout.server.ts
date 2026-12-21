import { redirect } from "@sveltejs/kit";
import { isNotFound } from "../../api/index.ts";
import type { LayoutServerLoad } from "./$types";

/**
 * Every screen shows the owner's profile. Before the first account there is nothing to show: create it.
 * A private profile is only for its owner: anyone else is asked to sign in.
 */
export const load: LayoutServerLoad = async ({ locals, parent, url }) => {
  const owner = locals.owner;
  if (!owner) redirect(303, "/inscription");
  try {
    const profile = await locals.api.me.profile(owner);
    return { owner, profile };
  } catch (e) {
    if (!isNotFound(e)) throw e;
    const { viewer } = await parent();
    if (viewer) throw e;
    redirect(303, `/connexion?redirect=${encodeURIComponent(url.pathname + url.search)}`);
  }
};
