/**
 * The owner freezes an artist's page: the API copies its figures over all time, with the picture the page shows.
 * The toast leads to the copy.
 */
import { toast } from "../../ui/snackbar/index.ts";
import { goto, refreshAll } from "$app/navigation";
import { api } from "../../api/index.ts";
import { m } from "../../paraglide/messages.js";
import { lookupUrl } from "../../ui/cover/index.ts";
import { momentsPath } from "../paths/index.ts";

export async function freezeMoment(artist: string): Promise<void> {
  let id: number;
  try {
    ({ id } = await api.moments.freeze(artist, lookupUrl({ kind: "artist", artist }, 500)));
  } catch {
    toast.error(m.moment_failed());
    return;
  }
  // The artist's page now links to its moments.
  await refreshAll();
  toast(m.moment_frozen(), {
    action: { label: m.moment_see(), onAction: () => goto(momentsPath(artist, id)) },
  });
}
