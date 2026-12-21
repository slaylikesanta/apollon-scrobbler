import { createFileRoute, redirect } from "@tanstack/react-router";

/** Reports were merged into the explorer (one period picker): old links land there, on the same period. */
const PERIODS = { semaine: "this_week", mois: "this_month", annee: "this_year" } as const;

export const Route = createFileRoute("/u/$userName/_profile/rapports")({
  beforeLoad: ({ params, search }) => {
    const p = (search as { periode?: string }).periode;
    throw redirect({
      to: "/u/$userName/explorer",
      params,
      search: { periode: p && p in PERIODS ? PERIODS[p as keyof typeof PERIODS] : undefined },
    });
  },
});
