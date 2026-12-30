<!--
  Every listen, newest first: the count in one sentence, then a block per day under its date, which
  stays in sight at the top while its listens scroll. Older ones load as the end comes near.
-->
<script lang="ts">
  import { tick } from "svelte";
  import { snapshot } from "$app/navigation";
  import { api, type Listen } from "../../api/index.ts";
  import { formatDayStringWithYear, formatPlays, formatWeekday } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Empty, More, PageHead, strong } from "../../ui/kit/index.ts";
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
  <PageHead statement={m.history_lead({ count: strong(formatPlays(total)) })} />
  {#if days.length === 0}
    <Empty>{m.home_empty()}</Empty>
  {/if}
  <div class="days">
    {#each days as [day, listens] (day)}
      <section>
        <h2 class="mtrl-title-medium">
          <span class="date">{formatWeekday(day)} {formatDayStringWithYear(day)}</span>
          <span class="mtrl-label-large quiet num">{formatPlays(listens.length)}</span>
        </h2>
        <ListenList {listens} {loved} owner={canEdit} timeOnly />
      </section>
    {/each}
  </div>
  {#if cursor !== null}<More {loading} {failed} onmore={loadOlder} />{/if}
</div>

<style>
  .page {
    gap: var(--mtrl-space-200);
  }
  .days {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--mtrl-space-200);
  }
  section {
    min-width: 0;
  }
  h2 {
    position: sticky;
    z-index: 2;
    top: var(--app-bar);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mtrl-space-200);
    min-height: 48px;
    background: var(--mtrl-sys-color-surface);
  }
  .date::first-letter {
    text-transform: uppercase;
  }
  .date {
    display: inline-block;
  }
</style>
