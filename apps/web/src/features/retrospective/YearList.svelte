<!--
  One list of a year in full (every artist, track or album, or every discovery): a table that loads its
  next rows when its end comes near. The year can be changed in place.
-->
<script lang="ts">
  import { tick } from "svelte";
  import { snapshot } from "$app/navigation";
  import { api, type YearList } from "../../api/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Empty, More, Tabs, TrackTable } from "../../ui/kit/index.ts";
  import { YEAR_LIST_SLUGS, yearListPath, type YearListSlug } from "../paths/index.ts";
  import { isTimed, LIST_PAGE, listItems, listLead, listTitle } from "./lists.ts";
  import { yearTabs } from "./model.ts";

  interface Props {
    owner: string;
    list: YearListSlug;
    /** The first rows. The page mounts this component anew for another list or year. */
    first: YearList;
    years: number[];
    thisYear: number;
    utcOffset: number;
  }
  let { owner, list, first, years, thisYear, utcOffset }: Props = $props();

  let more = $state.raw<YearList["items"]>([]);
  let loading = $state(false);
  let failed = $state(false);

  const rows = $derived([...first.items, ...more]);
  let ended = $state(false);
  const done = $derived(ended || rows.length >= first.total);
  // The explorer's periods are relative: only this year can be opened there.
  const items = $derived(listItems(rows, first.year === thisYear ? "this_year" : "all_time"));
  const found = $derived(list === "nouveaux-artistes" || list === "nouveaux-titres");
  const artists = $derived(list === "artistes" || list === "nouveaux-artistes");

  async function loadMore() {
    if (loading || done) return;
    loading = true;
    failed = false;
    try {
      const page = await api.stats.yearList(owner, YEAR_LIST_SLUGS[list], {
        year: first.year,
        utcOffset,
        limit: LIST_PAGE,
        offset: rows.length,
      });
      more = [...more, ...page.items];
      // The list can shrink while it is read (a deleted listen): no more rows is the end too.
      ended = page.items.length === 0;
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }

  // Coming back from an artist's page finds the rows already loaded, and the place in them.
  snapshot({
    id: "year-list",
    capture: () => ({ more, top: scrollY }),
    restore: (visit) => {
      more = visit.more;
      void tick().then(() => scrollTo(0, visit.top));
    },
  });
</script>

<div class="page">
  <header>
    <div>
      <h1>{listTitle(list)}</h1>
      <p class="num">{listLead(first)}</p>
    </div>
    <Tabs label={m.retro_years()} tabs={yearTabs(years, first.year, (y) => yearListPath(y, list))} />
  </header>

  {#if items.length === 0}
    <Empty>{m.retro_empty({ year: first.year })}</Empty>
  {:else}
    <TrackTable
      {items}
      round={artists}
      title={artists ? m.col_artist() : list === "albums" ? m.col_album() : m.col_title()}
      extra={found ? m.col_found() : isTimed(first.items) ? m.col_time_listened() : undefined}
      value={m.col_listens()}
    />
  {/if}

  {#if !done}<More {loading} {failed} onmore={loadMore} />{/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-5);
    padding: var(--space-4) var(--page-x) 0;
  }
  header {
    display: grid;
    gap: var(--space-5);
    min-width: 0;
  }
  header div {
    display: grid;
    gap: var(--space-1);
    min-width: 0;
  }
  h1 {
    font-size: var(--text-page);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }
  header p {
    color: var(--muted);
  }
</style>
