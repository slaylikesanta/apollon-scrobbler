import { ownerOf } from "../owner.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => ({
  lost: await locals.api.lost.list(ownerOf(locals)),
});
