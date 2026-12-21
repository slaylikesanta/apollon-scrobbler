import { redirect } from "@sveltejs/kit";
import { isOAuthRequest, safeRedirect } from "../../../auth/index.ts";
import type { PageServerLoad } from "./$types";

/** Sign in. Already signed in (and not signing in for an MCP client): straight to where the visitor was going. */
export const load: PageServerLoad = async ({ parent, url }) => {
  const search = Object.fromEntries(url.searchParams);
  const oauth = isOAuthRequest(search);
  const { viewer, owner } = await parent();
  const redirectTo = safeRedirect(search.redirect) ?? null;
  if (viewer && !oauth) redirect(303, redirectTo ?? "/");
  return { redirectTo, created: search.cree === "1", firstAccount: owner === null };
};
