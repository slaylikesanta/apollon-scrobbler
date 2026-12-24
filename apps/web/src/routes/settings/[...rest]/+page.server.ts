import { redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";

/** The former settings sub-pages are now sections of one page. */
const SECTION: Record<string, string> = {
  profil: "profile",
  apparence: "profile",
  cles: "players",
  tokens: "players",
  import: "import",
  instance: "instance",
};

export const load: PageServerLoad = ({ params }) => {
  const section = SECTION[params.rest.split("/")[0] ?? ""];
  redirect(308, section ? `/settings#${section}` : "/settings");
};
