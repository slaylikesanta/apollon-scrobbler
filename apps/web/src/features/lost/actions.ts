/**
 * The owner's answer about an artist they lost sight of. The toast undoes it: both answers make the artist leave
 * the section, and nothing else in the app brings a hidden one back.
 */
import { toast } from "../../ui/snackbar/index.ts";
import { refreshAll } from "$app/navigation";
import { api } from "../../api/index.ts";
import { m } from "../../paraglide/messages.js";

/** Long enough to read the message and change one's mind. */
const UNDO_MS = 10_000;

async function attempt(action: () => Promise<unknown>): Promise<boolean> {
  try {
    await action();
  } catch {
    toast.error(m.setting_failed());
    return false;
  }
  await refreshAll();
  return true;
}

async function choose(artist: string, choice: "keep" | "hide", done: string) {
  if (!(await attempt(() => api.lost.choose(artist, choice)))) return;
  toast(done, {
    duration: UNDO_MS,
    action: { label: m.undo(), onAction: () => attempt(() => api.lost.reset(artist)) },
  });
}

export const keepArtist = (artist: string) => choose(artist, "keep", m.lost_kept({ artist }));
export const hideArtist = (artist: string) => choose(artist, "hide", m.lost_hidden({ artist }));
