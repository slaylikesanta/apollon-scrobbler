<!-- Every listen, newest first, under a heading per day; older ones load at the bottom. -->
<script lang="ts">
  import { api, type Listen } from "../../api/index.ts";
  import { formatCount, formatDayStringWithYear } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Empty } from "../../ui/kit/index.ts";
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

  let more = $state<Listen[]>([]);
  let cursor = $state<number | null>(null);
  let loading = $state(false);

  // A new first page (after a delete, or another start date) starts the list again.
  $effect(() => {
    more = [];
    cursor = olderCursor(first);
  });

  const days = $derived(byDay([...first.listens, ...more]));

  async function loadOlder() {
    if (cursor === null) return;
    loading = true;
    try {
      const page = await api.listens.list(owner, { before: cursor, limit: PAGE_SIZE });
      more = [...more, ...page.listens];
      cursor = olderCursor(page);
    } finally {
      loading = false;
    }
  }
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

  {#if cursor !== null}
    <button class="older" onclick={loadOlder} disabled={loading}>
      {loading ? m.loading() : m.history_more()}
    </button>
  {/if}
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
      margin: 0 calc(-1 * var(--space-2)) calc(-1 * var(--space-4));
      padding: 0 10px 0 54px;
      border-bottom: 1px solid #1c1c1c;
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
  .older {
    justify-self: center;
    padding: 10px 20px;
    border: 0;
    border-radius: 999px;
    background: var(--raised);
    font-weight: 600;
  }
  .older:hover {
    background: var(--hover);
  }
</style>
