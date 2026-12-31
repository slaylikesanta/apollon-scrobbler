<!-- Filled cards laid on their side: the picture (round for an artist), then a label, a title and a detail. The card is a link when it has one. -->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Highlight } from "./items.ts";

  let { items }: { items: Highlight[] } = $props();
</script>

<ul>
  {#each items as item (item.label)}
    {@const round = item.lookup.kind === "artist"}
    <li class={["mtrl-card mtrl-card--filled", { "mtrl-card--interactive mtrl-card--link": item.href }]}>
      {#if item.href}<a class="mtrl-card__link" href={item.href} aria-label="{item.label} : {item.title}"></a>{/if}
      <span class={["art", { round }]}><Cover small {round} lookup={item.lookup} fallback={item.fallback} radius="0" /></span>
      <span class="text">
        <span class="mtrl-label-large quiet">{item.label}</span>
        <span class="mtrl-title-medium mtrl-truncate">{item.title}</span>
        {#if item.detail}<span class="mtrl-body-medium quiet num mtrl-truncate-2">{item.detail}</span>{/if}
      </span>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr));
    gap: var(--mtrl-space-100);
  }
  li {
    flex-direction: row;
    align-items: center;
    min-width: 0;
  }
  .art {
    width: 112px;
    flex: none;
  }
  .round {
    padding: var(--mtrl-space-150);
    padding-right: 0;
  }
  .text {
    display: grid;
    min-width: 0;
    padding: var(--mtrl-space-100) var(--mtrl-space-200);
  }
</style>
