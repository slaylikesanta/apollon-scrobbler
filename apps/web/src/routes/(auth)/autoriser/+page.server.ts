import { redirect } from "@sveltejs/kit";
import { isNotFound } from "../../../api/index.ts";
import type { PageServerLoad } from "./$types";

/** Consent page of the OAuth flow (Better Auth's `consentPage`): the signed query stays in the URL. */
export const load: PageServerLoad = async ({ locals, parent, url }) => {
  const { viewer } = await parent();
  if (!viewer)
    redirect(303, `/connexion?redirect=${encodeURIComponent(url.pathname + url.search)}`);
  const clientId = url.searchParams.get("client_id");
  let clientName: string | null = null;
  if (clientId) {
    try {
      clientName = (await locals.api.oauth.publicClient(clientId)).client_name ?? null;
    } catch (e) {
      if (!isNotFound(e)) throw e;
    }
  }
  return { clientName, userName: viewer.userName, valid: clientId !== null };
};
