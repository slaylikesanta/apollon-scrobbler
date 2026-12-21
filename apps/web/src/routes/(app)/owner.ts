import { redirect } from "@sveltejs/kit";

/** The owner's name for a page's load (without waiting for the layout): before the first account, sign up. */
export function ownerOf(locals: App.Locals): string {
  if (!locals.owner) redirect(303, "/inscription");
  return locals.owner;
}
