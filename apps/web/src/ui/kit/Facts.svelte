<!-- Facts as filled cards in equal columns: a label, its value, a detail. -->
<script lang="ts">
  import type { Fact } from "./items.ts";

  let { facts }: { facts: Fact[] } = $props();
</script>

<dl>
  {#each facts as fact (fact.label)}
    <div class="mtrl-card mtrl-card--filled">
      <dt class="mtrl-label-large quiet">{fact.label}</dt>
      <dd class="mtrl-title-large num">{fact.value}</dd>
      {#if fact.detail}<dd class="mtrl-body-medium quiet num">{fact.detail}</dd>{/if}
    </div>
  {/each}
</dl>

<style>
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
    gap: var(--mtrl-space-100);
  }
  .mtrl-card {
    gap: var(--mtrl-space-50);
    padding: var(--mtrl-space-200);
  }
  dd {
    overflow-wrap: anywhere;
  }
</style>
