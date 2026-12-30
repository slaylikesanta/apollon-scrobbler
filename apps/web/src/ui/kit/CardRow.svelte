<!-- Cards in a row that scrolls sideways, to the edges of the window when it is compact. -->
<script lang="ts">
  import type { Item } from "./items.ts";
  import MediaCard from "./MediaCard.svelte";

  let { items, ranked = false }: { items: Item[]; ranked?: boolean } = $props();
</script>

<ol data-row>
  {#each items as item, i (item.title + (item.subtitle ?? "") + i)}
    <li><MediaCard {item} rank={ranked ? i + 1 : undefined} /></li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 168px;
    gap: var(--mtrl-space-100);
    margin: 0 calc(-1 * var(--page-x));
    padding: 0 var(--page-x);
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scroll-padding: 0 var(--page-x);
    scrollbar-width: none;
  }
  li {
    min-width: 0;
    scroll-snap-align: start;
  }
  @media (min-width: 840px) {
    ol {
      grid-auto-columns: calc((100% - 4 * var(--mtrl-space-200)) / 5);
      gap: var(--mtrl-space-200);
      margin: 0;
      padding: 0;
      scroll-padding: 0;
    }
  }
</style>
