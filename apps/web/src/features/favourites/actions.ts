/** The owner's changes on the favourites screen: each says how it went, then reloads the page's data. */
import { toast } from "../../ui/snackbar/index.ts";
import { refreshAll } from "$app/navigation";
import { api, type Favourite } from "../../api/index.ts";
import { m } from "../../paraglide/messages.js";

async function run(action: () => Promise<unknown>, done: string) {
  try {
    await action();
    toast(done);
    await refreshAll();
  } catch {
    toast.error(m.setting_failed());
  }
}

export const unloveTrack = (f: Pick<Favourite, "artist" | "track">) =>
  run(() => api.favourites.unlove({ artist: f.artist, track: f.track }), m.loved_removed());
export const clearObsession = () =>
  run(() => api.favourites.clearObsession(), m.obsession_cleared());
export const removeObsessionPeriod = (id: number) =>
  run(() => api.favourites.deleteObsessionPeriod(id), m.obsession_removed());
