import { redirect } from "@sveltejs/kit";
import { keysOf } from "../../../features/tokens/index.ts";
import type { PageServerLoad } from "./$types";

/** Settings are the owner's: anyone else signs in first. Tokens and instance settings in parallel. */
export const load: PageServerLoad = async ({ locals, parent, url }) => {
  const { viewer } = await parent();
  if (!viewer) redirect(303, `/connexion?redirect=${encodeURIComponent("/reglages")}`);
  const [keys, instance] = await Promise.all([
    locals.api.tokens.list().then(keysOf),
    viewer.owner ? locals.api.instance.settings() : null,
  ]);
  return { me: viewer, keys, instance, origin: url.origin };
};
