<!-- Cards in a grid (albums). -->
<script lang="ts">
  import type { Item } from "./items.ts";
  import MediaCard from "./MediaCard.svelte";

  let { items, ranked = false }: { items: Item[]; ranked?: boolean } = $props();
</script>

<ol>
  {#each items as item, i (item.title + (item.subtitle ?? "") + i)}
    <li><MediaCard {item} rank={ranked ? i + 1 : undefined} /></li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(152px, 42vw), 1fr));
    gap: var(--mtrl-space-100);
  }
  li {
    min-width: 0;
  }
  @media (min-width: 840px) {
    ol {
      grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
      gap: var(--mtrl-space-200);
    }
  }
</style>
