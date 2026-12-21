/**
 * Whose instance this is. A personal instance has one profile, the first account's, and every page shows it.
 * The name never changes once set, so it is read once per isolate. An empty instance (before the first
 * account, a few minutes in its life) is asked on each request, so the new account shows at once.
 */
let known: string | null = null;

export async function instanceOwner(
  read: () => Promise<{ owner: string | null }>,
): Promise<string | null> {
  if (known) return known;
  const { owner } = await read();
  if (owner) known = owner;
  return owner;
}

/** For tests: start from an isolate that has read nothing. */
export function forgetOwner(): void {
  known = null;
}
