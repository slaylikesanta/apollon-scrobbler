import { isUnauthorized, type Me } from "../api/index.ts";
import type { LayoutServerLoad } from "./$types";

/** Who is signed in (GET /v1/me; a 401 means nobody) and whose instance this is. */
export const load: LayoutServerLoad = async ({ locals }) => {
  let viewer: Me | null = null;
  try {
    viewer = await locals.api.me.get();
  } catch (e) {
    if (!isUnauthorized(e)) throw e;
  }
  return { viewer, owner: locals.owner };
};
