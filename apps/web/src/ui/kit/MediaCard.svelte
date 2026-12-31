<!--
  An item as a filled card: its picture (round for an artist), its name, the line under it (a link of its own when it has one) and
  its figure. The whole card leads to the item.
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Item } from "./items.ts";

  let { item, rank }: { item: Item; rank?: number } = $props();
  const id = $props.id();
  const round = $derived(item.lookup?.kind === "artist");
</script>

<div class="mtrl-card mtrl-card--filled mtrl-card--interactive mtrl-card--link">
  <a class="mtrl-card__link" href={item.href} aria-labelledby={id}></a>
  <div class={["mtrl-card__media", { round }]}>
    <Cover {round} lookup={item.lookup} mbid={item.mbid} youtube={item.youtube} radius="0" />
  </div>
  <div class="text">
    <span class="mtrl-title-medium mtrl-truncate" {id}>{#if rank}<span class="num">{rank}.</span>{" "}{/if}{item.title}</span>
    {#if item.subtitle}
      <span class="mtrl-body-medium mtrl-truncate quiet">
        {#if item.subtitleHref}<a href={item.subtitleHref}>{item.subtitle}</a>{:else}{item.subtitle}{/if}
      </span>
    {/if}
    {#if item.detail}<span class="mtrl-body-medium quiet num">{item.detail}</span>{/if}
  </div>
</div>

<style>
  .mtrl-card {
    height: 100%;
  }
  .round {
    padding: var(--mtrl-space-200) var(--mtrl-space-200) 0;
  }
  .text {
    display: grid;
    min-width: 0;
    padding: var(--mtrl-space-200);
  }
</style>
