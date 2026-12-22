import { isUnauthorized, type Me } from "../api/index.ts";
import type { LayoutServerLoad } from "./$types";

/** Who is signed in (GET /v1/me; a 401 means nobody) whose instance this is, and the theme. */
export const load: LayoutServerLoad = async ({ locals }) => {
  let viewer: Me | null = null;
  try {
    viewer = await locals.api.me.get();
  } catch (e) {
    if (!isUnauthorized(e)) throw e;
  }
  return { viewer, owner: locals.owner, theme: locals.theme };
};
