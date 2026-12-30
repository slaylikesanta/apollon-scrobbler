<!--
  One list of a year in full (every artist, track or album, or every discovery): a list that loads its
  next rows when its end comes near. The year can be changed in place.
-->
<script lang="ts">
  import { tick } from "svelte";
  import { snapshot } from "$app/navigation";
  import { api, type YearList } from "../../api/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Empty, More, PageHead, Tabs, TrackRows } from "../../ui/kit/index.ts";
  import { YEAR_LIST_SLUGS, yearListPath, type YearListSlug } from "../paths/index.ts";
  import { LIST_PAGE, listItems, listLead, listTitle } from "./lists.ts";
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
  const artists = $derived(list === "artists" || list === "new-artists");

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

<div class="page tabbed">
  <Tabs label={m.retro_years()} tabs={yearTabs(years, first.year, (y) => yearListPath(y, list))} />
  <PageHead title={listTitle(list)} lead={listLead(first)} />

  {#if items.length === 0}
    <Empty>{m.retro_empty({ year: first.year })}</Empty>
  {:else}
    <TrackRows {items} ranked round={artists} />
  {/if}

  {#if !done}<More {loading} {failed} onmore={loadMore} />{/if}
</div>
