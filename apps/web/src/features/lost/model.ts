/** What the lost artists' page opens with (no I/O, no UI). */
import { formatCount } from "../../lib/format/index.ts";
import { m } from "../../paraglide/messages.js";
import { strong } from "../../ui/kit/statement.ts";

/** "88 artistes que tu n'écoutes plus depuis plus de 2 ans.": how many are left to answer, and since when. */
export function lostStatement(remaining: number, years: number): string {
  const count = formatCount(remaining);
  const artists = remaining > 1 ? m.artists_count_many({ count }) : m.artists_count_one({ count });
  return m.lost_statement({ count: strong(artists), years });
}
