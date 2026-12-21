/** Small rules of the settings screen, kept apart from the components so they are tested on their own. */

/** The address a ListenBrainz client is given: the site's origin (it serves /1 like listenbrainz.org). */
export const serverAddress = (origin: string) => `${origin.replace(/\/+$/, "")}/`;

/** A datetime-local value ("2026-12-21T14:30") as the manual form's date and time; empty means now. */
export function splitWhen(value: string): { when: "now" | "other"; date: string; time: string } {
  const [date = "", time = ""] = value.split("T");
  return value
    ? { when: "other", date, time: time.slice(0, 5) }
    : { when: "now", date: "", time: "" };
}
