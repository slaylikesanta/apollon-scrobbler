<!--
  Facts as flat rows in two columns (one on a phone), split by thin lines: the label in small grey
  capitals with its detail under it on the left, the value on the right.
-->
<script lang="ts">
  import type { Fact } from "./items.ts";

  let { facts }: { facts: Fact[] } = $props();
</script>

<dl>
  {#each facts as fact (fact.label)}
    <div class="row">
      <dt>
        <span class="label">{fact.label}</span>
        {#if fact.detail}<span class="detail num">{fact.detail}</span>{/if}
      </dt>
      <dd class="num">{fact.value}</dd>
    </div>
  {/each}
</dl>

<style>
  dl {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: var(--space-6);
    margin: 0;
  }
  @media (max-width: 699px) {
    dl {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-width: 0;
    padding: var(--space-4) 0;
    border-bottom: 1px solid var(--line);
  }
  dt {
    display: grid;
    gap: 4px;
    min-width: 0;
  }
  .label {
    color: var(--muted);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .detail {
    overflow: hidden;
    color: var(--faint);
    font-size: var(--text-m);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  dd {
    flex: none;
    max-width: 55%;
    margin: 0;
    overflow: hidden;
    font-size: var(--text-lead);
    font-weight: 600;
    text-align: right;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
