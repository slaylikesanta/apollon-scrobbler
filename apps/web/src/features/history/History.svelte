<!--
  Every listen, newest first: the count in one sentence, then a block per day, its date beside its listens
  on a wide screen (staying in sight while they scroll) and above them on a phone. Older ones load as the end comes near.
-->
<script lang="ts">
  import { tick } from "svelte";
  import { snapshot } from "$app/navigation";
  import { api, type Listen } from "../../api/index.ts";
  import { formatDayStringWithYear, formatPlays, formatWeekday } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Empty, More, Statement, strong } from "../../ui/kit/index.ts";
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
    <span class="kind">{m.history_title()}</span>
    <Statement tag="h1" text={m.history_lead({ count: strong(formatPlays(total)) })} />
  </header>
  {#if days.length === 0}
    <Empty>{m.home_empty()}</Empty>
  {/if}
  <div class="days">
    {#each days as [day, listens] (day)}
      <section>
        <h2>
          <span class="weekday">{formatWeekday(day)}</span>
          <span class="date">{formatDayStringWithYear(day)}</span>
          <span class="count num">{formatPlays(listens.length)}</span>
        </h2>
        <ListenList {listens} {loved} owner={canEdit} timeOnly albums />
      </section>
    {/each}
  </div>
  {#if cursor !== null}<More {loading} {failed} onmore={loadOlder} />{/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-7);
    padding: var(--page-top) var(--page-x) 0;
  }
  header {
    display: grid;
    gap: var(--space-3);
  }
  .kind {
    color: var(--faint);
    font-size: var(--text-s);
  }
  .days {
    display: grid;
  }
  section {
    display: grid;
    align-items: start;
    min-width: 0;
    padding: var(--space-3) 0 var(--space-5);
    border-top: 1px solid var(--line);
  }
  /* On a phone the day stays under the top bar while its listens scroll: the date, then the count at the end. */
  h2 {
    position: sticky;
    z-index: 2;
    top: var(--topbar);
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
    padding: var(--space-2) 0;
    background: var(--bg);
    font-size: var(--text-lead);
    font-weight: 700;
    letter-spacing: -0.01em;
  }
  .weekday {
    color: var(--muted);
    font-weight: 500;
  }
  .weekday::first-letter {
    text-transform: uppercase;
  }
  .count {
    margin-left: auto;
    color: var(--faint);
    font-size: var(--text-s);
    font-weight: 500;
    letter-spacing: 0;
  }
  /* On a wide screen the day is a column of its own, in sight beside its listens. */
  @media (min-width: 900px) {
    section {
      grid-template-columns: 200px minmax(0, 1fr);
      gap: var(--space-5);
      padding: var(--space-5) 0 var(--space-6);
    }
    h2 {
      top: var(--space-5);
      display: grid;
      gap: 2px;
      padding: var(--space-2) 0 0;
      background: none;
      font-size: var(--text-figure);
      letter-spacing: -0.02em;
      line-height: 1.2;
    }
    .weekday {
      font-size: var(--text-s);
      letter-spacing: 0;
    }
    .count {
      margin: var(--space-1) 0 0;
    }
  }
</style>
