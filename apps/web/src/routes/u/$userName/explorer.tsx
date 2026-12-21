import { createFileRoute } from "@tanstack/react-router";
import { Explorer, loadExplorer, parseExplorerSearch } from "../../../features/explorer/index.ts";
import { m } from "../../../paraglide/messages.js";
import { pageTitle } from "../../../ui/brand/index.ts";

/** Explorer: ?periode=…&artiste=…&album=… (see features/explorer/model.ts). */
export const Route = createFileRoute("/u/$userName/explorer")({
  validateSearch: parseExplorerSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ params, deps }) => loadExplorer(params.userName, deps),
  head: ({ params }) => ({ meta: [{ title: pageTitle(m.explore_title(), params.userName) }] }),
  component: ExplorerPage,
});

function ExplorerPage() {
  return (
    <Explorer
      userName={Route.useParams().userName}
      search={Route.useSearch()}
      data={Route.useLoaderData()}
    />
  );
}
