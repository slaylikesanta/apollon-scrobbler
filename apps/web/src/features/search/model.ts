/** The order of search results that show their figures. */

/**
 * Names typed in full first, then the most listened: the API puts names that start with the query first,
 * which reads as disorder in a numbered list with its listens beside it.
 */
export function byListens<T extends { listenCount: number }>(
  items: T[],
  query: string,
  name: (item: T) => string,
): T[] {
  const q = query.trim().toLowerCase();
  const exact = (item: T) => Number(name(item).toLowerCase() === q);
  return items.toSorted((a, b) => exact(b) - exact(a) || b.listenCount - a.listenCount);
}
