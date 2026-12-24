/** An artist's frozen moments: which one the page shows, and the dates that lead to the others. */
import type { ArtistMoment } from "../../api/index.ts";
import { formatDate, formatParisDateTime } from "../../lib/format/index.ts";
import type { Tab } from "../../ui/kit/index.ts";
import { momentsPath } from "../paths/index.ts";

/** The moment asked for by its id, else the newest (the list is newest first); null when there is none. */
export const chosenMoment = (moments: ArtistMoment[], id?: number): ArtistMoment | null =>
  moments.find((m) => m.id === id) ?? moments[0] ?? null;

/** One tab per moment, named by its day; moments of the same day also say their time. */
export function momentTabs(moments: ArtistMoment[], current: ArtistMoment, artist: string): Tab[] {
  const days = moments.map((m) => formatDate(m.capturedAt));
  return moments.map((m, i) => ({
    label:
      days.indexOf(days[i]!) !== days.lastIndexOf(days[i]!)
        ? formatParisDateTime(m.capturedAt)
        : days[i]!,
    href: momentsPath(artist, m.id),
    current: m.id === current.id,
  }));
}
