import { createFileRoute } from "@tanstack/react-router";
import { isPeriod, type Period } from "../../../../features/explorer/index.ts";
import { FavouritesProvider } from "../../../../features/favourites/index.ts";
import { Home, loadHome } from "../../../../features/home/index.ts";
import { pageTitle } from "../../../../ui/brand/index.ts";

/** Home of a profile (Accueil): ?periode=this_week|this_month|this_year|all_time. */
export const Route = createFileRoute("/u/$userName/_profile/")({
  validateSearch: (search: Record<string, unknown>): { periode?: Period } => ({
    periode: isPeriod(search.periode) ? search.periode : undefined,
  }),
  loaderDeps: ({ search }) => ({ period: search.periode }),
  loader: ({ params, deps }) => loadHome(params.userName, deps.period),
  head: ({ params }) => ({ meta: [{ title: pageTitle(params.userName) }] }),
  component: HomePage,
});

function HomePage() {
  const { userName } = Route.useParams();
  const { viewer } = Route.useRouteContext();
  const data = Route.useLoaderData();
  const owner = viewer !== null && viewer.userName.toLowerCase() === userName.toLowerCase();
  return (
    <FavouritesProvider
      owner={owner}
      loved={data.favourites.loved}
      obsession={data.favourites.obsession}
    >
      <Home userName={userName} data={data} />
    </FavouritesProvider>
  );
}
