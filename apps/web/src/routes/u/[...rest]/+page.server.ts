import { redirect } from "@sveltejs/kit";
import { legacyPath } from "../../../features/paths/index.ts";
import type { PageServerLoad } from "./$types";

/** Addresses of the multi-profile app (/u/<name>/…) lead to the same screen of this one. */
export const load: PageServerLoad = ({ params, url }) => {
  redirect(308, legacyPath(params.rest, url.searchParams));
};
