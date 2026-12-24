import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

/** The former manual scrobble page is a section of the settings. */
export const load: PageServerLoad = () => redirect(308, "/settings#listen");
