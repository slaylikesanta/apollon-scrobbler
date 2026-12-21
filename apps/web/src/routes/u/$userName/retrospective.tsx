import { createFileRoute } from "@tanstack/react-router";
import { api } from "../../../api/index.ts";
import { WrappedReview } from "../../../features/apollon/index.ts";
import { utcOffset } from "../../../lib/timezone.ts";
import { m } from "../../../paraglide/messages.js";
import { pageTitle } from "../../../ui/brand/index.ts";

export const Route = createFileRoute("/u/$userName/retrospective")({
  validateSearch: (search: Record<string, unknown>): { annee?: number } => {
    const year = Number(search.annee);
    return { annee: Number.isInteger(year) && year > 1900 && year < 3000 ? year : undefined };
  },
  loaderDeps: ({ search }) => ({ year: search.annee }),
  // One request: the review carries the year of the first listen (for the year picker). It used to wait for
  // it, then ask for the all-time summary, whose full-history scans were the slowest query of the app.
  loader: ({ params, deps }) =>
    api.stats.wrapped(params.userName, { year: deps.year, utcOffset: utcOffset() }),
  head: ({ params }) => ({
    meta: [{ title: pageTitle(m.title_wrapped_of({ user: params.userName })) }],
  }),
  component: () => {
    const wrapped = Route.useLoaderData();
    return (
      <WrappedReview
        userName={Route.useParams().userName}
        wrapped={wrapped}
        firstYear={wrapped.firstYear}
      />
    );
  },
});
