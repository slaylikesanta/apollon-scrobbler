import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

/** A personal instance has one account: this page only exists until it is created. */
export const load: PageServerLoad = async ({ parent }) => {
  const { owner } = await parent();
  if (owner) redirect(303, "/connexion");
  return {};
};
