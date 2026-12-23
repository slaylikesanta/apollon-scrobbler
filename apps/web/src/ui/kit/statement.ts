/**
 * A sentence whose figures stand out ("Ce mois-ci, tu as écouté 5 436 minutes…"): the words in grey,
 * the marked parts in ink. Models mark a value with `strong()` before handing it to a message, so the
 * sentence stays one translatable string.
 */
const OPEN = "\uE000";
const CLOSE = "\uE001";
const LINK = "\uE002";

export interface StatementPart {
  text: string;
  strong: boolean;
  href?: string;
}

/** Marks a value to stand out in a statement, as a link when `href` is given. */
export const strong = (value: string, href?: string) =>
  `${OPEN}${value}${href ? LINK + href : ""}${CLOSE}`;

/** The sentence cut into plain and marked parts, in order. */
export function statementParts(sentence: string): StatementPart[] {
  const parts: StatementPart[] = [];
  let rest = sentence;
  while (rest) {
    const open = rest.indexOf(OPEN);
    const close = rest.indexOf(CLOSE, open);
    if (open < 0 || close < 0) break;
    if (open > 0) parts.push({ text: rest.slice(0, open), strong: false });
    const [text = "", href] = rest.slice(open + 1, close).split(LINK);
    parts.push(href ? { text, strong: true, href } : { text, strong: true });
    rest = rest.slice(close + 1);
  }
  if (rest) parts.push({ text: rest, strong: false });
  return parts;
}

/** The sentence as plain text (a page title, a test). */
export const statementText = (sentence: string) =>
  statementParts(sentence)
    .map((p) => p.text)
    .join("");
