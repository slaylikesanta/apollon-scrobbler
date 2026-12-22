<!-- Every listen, newest first, under a heading per day; older ones load as the end comes near. -->
<script lang="ts">
  import { tick } from "svelte";
  import { snapshot } from "$app/navigation";
  import { api, type Listen } from "../../api/index.ts";
  import { formatCount, formatDayStringWithYear } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Empty, More } from "../../ui/kit/index.ts";
  import { ListenList, olderCursor, PAGE_SIZE } from "../listens/index.ts";
  import { byDay } from "./model.ts";

  interface Props {
    owner: string;
    first: { listens: Listen[]; oldestListenedAt: number | null };
    total: number;
    loved: Set<string>;
    canEdit: boolean;
  }
  let { owner, first, total, loved, canEdit }: Props = $props();

  let more = $state.raw<Listen[]>([]);
  let cursor = $state<number | null>(null);
  let loading = $state(false);
  let failed = $state(false);

  // A new first page (after a delete, or another start date) starts the list again.
  $effect(() => {
    more = [];
    cursor = olderCursor(first);
  });

  const days = $derived(byDay([...first.listens, ...more]));

  async function loadOlder() {
    if (loading || cursor === null) return;
    loading = true;
    failed = false;
    try {
      const page = await api.listens.list(owner, { before: cursor, limit: PAGE_SIZE });
      more = [...more, ...page.listens];
      cursor = olderCursor(page);
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }

  // Coming back from an artist's page finds the listens already loaded, and the place in them.
  snapshot({
    id: "history",
    capture: () => ({ more, cursor, top: scrollY }),
    restore: (visit) => {
      more = visit.more;
      cursor = visit.cursor;
      void tick().then(() => scrollTo(0, visit.top));
    },
  });
</script>

<div class="page">
  <header>
    <h1>{m.history_title()}</h1>
    <p class="num">{m.history_lead({ count: formatCount(total) })}</p>
  </header>

  <div class="heads" aria-hidden="true">
    <span>{m.col_title()}</span><span class="h-album">{m.col_album()}</span><span class="h-time">{m.col_time()}</span>
  </div>

  {#if days.length === 0}
    <Empty>{m.home_empty()}</Empty>
  {/if}

  {#each days as [day, listens] (day)}
    <section>
      <h2>{formatDayStringWithYear(day)} <span class="num">· {formatCount(listens.length)}</span></h2>
      <ListenList {listens} {loved} owner={canEdit} timeOnly albums />
    </section>
  {/each}

  {#if cursor !== null}<More {loading} {failed} onmore={loadOlder} />{/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-5);
    padding: var(--space-4) var(--page-x) 0;
  }
  header {
    display: grid;
    gap: var(--space-1);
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
  section {
    display: grid;
    gap: 0;
  }
  .heads {
    display: none;
  }
  @media (min-width: 900px) {
    .heads {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 0.8fr) 120px;
      gap: 12px;
      height: 32px;
      align-items: center;
      margin-bottom: calc(-1 * var(--space-4));
      /* Past the covers: 32px and the gap. */
      padding-left: 44px;
      border-bottom: 1px solid var(--line-row);
      color: var(--faint);
      font-size: var(--text-label);
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .h-time {
      text-align: right;
    }
  }
  h2 {
    position: sticky;
    z-index: 2;
    top: 52px;
    padding: 10px 0 6px;
    background: var(--bg);
    color: var(--muted);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  h2 span {
    color: var(--faint);
  }
  @media (min-width: 1024px) {
    h2 {
      top: 60px;
    }
  }
</style>
