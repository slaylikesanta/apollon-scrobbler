/**
 * What the owner can do to a listen from its row: love it, make it their obsession, delete it.
 * Each runs in the browser, says how it went in a toast, then reloads the page's data.
 */
import { toast } from "../../ui/snackbar/index.ts";
import { refreshAll } from "$app/navigation";
import { api, type Listen, type Track } from "../../api/index.ts";
import { m } from "../../paraglide/messages.js";

const ref = (t: Track) => ({
  artist: t.artist,
  track: t.track,
  album: t.album ?? null,
  mbids: { recording: t.mbids?.recording ?? null, release: t.mbids?.release ?? null },
});

async function run(action: () => Promise<unknown>, done: string, failed = m.setting_failed()) {
  try {
    await action();
    toast(done);
    await refreshAll();
  } catch {
    toast.error(failed);
  }
}

export const love = (t: Track) => run(() => api.favourites.love(ref(t)), m.loved_added());
export const unlove = (t: Track) =>
  run(() => api.favourites.unlove({ artist: t.artist, track: t.track }), m.loved_removed());
export const makeObsession = (t: Track) =>
  run(() => api.favourites.setObsession(ref(t)), m.obsession_set());
export const deleteListen = (l: Listen) =>
  run(
    () => api.listens.delete({ listenedAt: l.listenedAt, id: l.id }),
    m.listen_deleted(),
    m.listen_delete_failed(),
  );
