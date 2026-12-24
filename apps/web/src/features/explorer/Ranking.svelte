<!--
  A period's whole ranking of artists, albums or tracks: the first rows come with the page, the next ones as
  its end comes near. The page mounts it anew for another period or ranking.
-->
<script lang="ts">
  import { tick } from "svelte";
  import { snapshot } from "$app/navigation";
  import { api, type Top } from "../../api/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { CoverGrid, Empty, More, TrackRows, TrackTable } from "../../ui/kit/index.ts";
  import { topItems } from "./items.ts";
  import { type ExplorerPeriod, type RankedView, VIEWS } from "./model.ts";

  interface Props {
    owner: string;
    view: RankedView;
    periode: ExplorerPeriod;
    first: Pick<Top, "items" | "total">;
  }
  let { owner, view, periode, first }: Props = $props();

  /** The most the API gives at once: each page ranks the whole period again, so few large ones. */
  const PAGE = 100;

  let more = $state.raw<Top["items"]>([]);
  let loading = $state(false);
  let failed = $state(false);
  let ended = $state(false);

  const rows = $derived([...first.items, ...more]);
  const done = $derived(ended || rows.length >= first.total);
  const items = $derived(topItems(view, rows, periode));

  async function loadMore() {
    if (loading || done) return;
    loading = true;
    failed = false;
    try {
      const page = await api.stats.top(owner, VIEWS[view], {
        range: periode,
        limit: PAGE,
        offset: rows.length,
      });
      more = [...more, ...page.items];
      // The ranking can shrink while it is read (a deleted listen): no more rows is the end too.
      ended = page.items.length === 0;
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }

  // Coming back from an artist's page finds the rows already loaded, and the place in them.
  snapshot({
    id: "ranking",
    capture: () => ({ more, top: scrollY }),
    restore: (visit) => {
      more = visit.more;
      void tick().then(() => scrollTo(0, visit.top));
    },
  });
</script>

{#if items.length === 0}
  <Empty>{m.period_empty()}</Empty>
{:else if view === "albums"}
  <CoverGrid {items} ranked />
{:else if view === "tracks"}
  <TrackTable {items} title={m.col_title()} extra={m.col_album()} value={m.col_listens()} />
{:else}
  <TrackRows {items} ranked round />
{/if}
{#if !done}<More {loading} {failed} onmore={loadMore} />{/if}
