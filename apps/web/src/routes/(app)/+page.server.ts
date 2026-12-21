import { DEFAULT_PERIOD, isPeriod } from "../../features/explorer/model.ts";
import { loadHome } from "../../features/home/load.ts";
import type { PageServerLoad } from "./$types";
import { ownerOf } from "./owner.ts";

export const load: PageServerLoad = async ({ locals, url }) => {
  const p = url.searchParams.get("periode");
  const period = isPeriod(p) ? p : DEFAULT_PERIOD;
  return { home: await loadHome(locals.api, ownerOf(locals), period, locals.utcOffset) };
};
