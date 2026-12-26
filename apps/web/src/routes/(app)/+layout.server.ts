import { error, redirect } from "@sveltejs/kit";
import { isNotFound, orEmpty } from "../../api/index.ts";
import { localYear } from "../../lib/timezone.ts";
import type { LayoutServerLoad } from "./$types";

/**
 * Every screen shows the owner's profile. Before the first account there is nothing to show: create it.
 * A private profile is only for its owner: a visitor is asked to sign in, another account gets a 404.
 */
export const load: LayoutServerLoad = async ({ locals, parent, url }) => {
  const owner = locals.owner;
  if (!owner) redirect(303, "/signup");
  try {
    const [profile, { years }] = await Promise.all([
      locals.api.me.profile(owner),
      orEmpty(locals.api.stats.years(owner, { utcOffset: locals.utcOffset }), () => ({
        years: [],
      })),
    ]);
    return { owner, profile, years, thisYear: localYear(locals.utcOffset) };
  } catch (e) {
    if (!isNotFound(e)) throw e;
    const { viewer } = await parent();
    if (viewer) error(404);
    redirect(303, `/login?redirect=${encodeURIComponent(url.pathname + url.search)}`);
  }
};
