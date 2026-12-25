/** What the catalogues say of an artist or a track, as the page writes it. What is not known is left out. */
import type { ArtistSheet, Member } from "../../edge/artist-sheet.ts";
import type { TrackCredits, TrackSheet } from "../../edge/track-sheet.ts";
import type { Excerpt, Story } from "../../edge/wikipedia.ts";
import {
  formatDayStringWithYear,
  formatPartialDate,
  formatTrackLength,
} from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import { getLocale } from "../../paraglide/runtime.js";

export interface Row {
  label: string;
  value: string;
}

const line = (parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const rows = (all: [string, string | null | undefined | false][]): Row[] =>
  all.flatMap(([label, value]) => (value ? [{ label, value }] : []));

const language = () => (getLocale() === "en" ? "en" : "fr");

/** "France · hip-hop, pop" */
export const artistFacts = (a: ArtistSheet) =>
  line([a.country?.[language()], a.genres.map((g) => g[language()]).join(", ")]);

/** Birth and death of a person, start and end of a group, then the members or the person's groups. */
export function artistRows(a: ArtistSheet, members: Member[] = a.members): Row[] {
  const begin = [a.begin && formatPartialDate(a.begin), a.from?.[language()]]
    .filter(Boolean)
    .join(", ");
  const end = a.end && formatPartialDate(a.end);
  const names = (present: boolean) =>
    members
      .filter((x) => x.present === present)
      .map((x) => x.name)
      .join(", ");
  if (a.kind === "person")
    return rows([
      [m.about_born(), begin],
      [m.about_died(), end],
      [m.about_groups(), members.map((x) => x.name).join(", ")],
    ]);
  return rows([
    [m.about_formed(), begin],
    [m.about_ended(), end],
    [m.about_members(), names(true)],
    [m.about_former_members(), names(false)],
  ]);
}

/** "3:20 · 21 oct. 2022 · Midnights", on the album the library has it on. */
export const trackFacts = (t: TrackSheet, album: string | null) =>
  line([
    t.duration > 0 && formatTrackLength(t.duration),
    t.releaseDate && formatDayStringWithYear(t.releaseDate),
    album ?? t.album,
  ]);

export const creditRows = (c: TrackCredits): Row[] =>
  rows([
    [m.about_writers(), c.writers.join(", ")],
    [m.about_producers(), c.producers.join(", ")],
    [m.about_mixers(), c.mixers.join(", ")],
    [m.about_samples(), c.samples.map((s) => `${s.title} (${s.artist})`).join(", ")],
  ]);

/** The story in the page's language, else in the other one. */
export function storyFor(story: Story | null): (Excerpt & { lang: "fr" | "en" }) | null {
  const mine = language();
  for (const lang of [mine, mine === "en" ? "fr" : "en"] as const) {
    const excerpt = story?.[lang];
    if (excerpt) return { ...excerpt, lang };
  }
  return null;
}
