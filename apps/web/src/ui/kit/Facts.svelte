<!--
  Facts in equal columns (three on a computer, two on a tablet, one on a phone), each under a thin
  line: a small uppercase label, the value right under it, a grey detail.
-->
<script lang="ts">
  import type { Fact } from "./items.ts";

  let { facts }: { facts: Fact[] } = $props();
</script>

<dl>
  {#each facts as fact (fact.label)}
    <div class="fact">
      <dt>{fact.label}</dt>
      <dd class="num value">{fact.value}</dd>
      {#if fact.detail}<dd class="num detail">{fact.detail}</dd>{/if}
    </div>
  {/each}
</dl>

<style>
  dl {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: var(--space-6);
    margin: 0;
  }
  @media (max-width: 1023px) {
    dl {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 599px) {
    dl {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .fact {
    display: grid;
    align-content: start;
    gap: 6px;
    min-width: 0;
    padding: var(--space-4) 0 var(--space-5);
    border-top: 1px solid var(--line);
  }
  dt {
    color: var(--muted);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  dd {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .value {
    font-size: var(--text-figure);
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.2;
  }
  .detail {
    color: var(--faint);
    font-size: var(--text-s);
  }
</style>
