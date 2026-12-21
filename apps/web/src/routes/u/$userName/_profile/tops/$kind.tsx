import { createFileRoute, redirect } from "@tanstack/react-router";
import { isPeriod } from "../../../../../features/explorer/index.ts";

/** The full tops were merged into the explorer: old links land there, on the same period when it still exists. */
export const Route = createFileRoute("/u/$userName/_profile/tops/$kind")({
  beforeLoad: ({ params, search }) => {
    const p = (search as { periode?: string }).periode;
    throw redirect({
      to: "/u/$userName/explorer",
      params: { userName: params.userName },
      search: { periode: isPeriod(p) ? p : undefined },
    });
  },
});
