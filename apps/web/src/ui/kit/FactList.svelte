<!--
  A list read from top to bottom: on each row the label on the left, the value on the right,
  and a grey detail under the label. Thin rules between rows.
-->
<script lang="ts">
  let { rows }: { rows: { label: string; value: string; detail?: string }[] } = $props();
</script>

<dl>
  {#each rows as row (row.label)}
    <div class="row">
      <dt>
        {row.label}
        {#if row.detail}<span class="detail num">{row.detail}</span>{/if}
      </dt>
      <dd class="num">{row.value}</dd>
    </div>
  {/each}
</dl>

<style>
  dl {
    max-width: 720px;
    margin: 0;
    border-top: 1px solid var(--line);
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-height: 60px;
    padding: 12px 0;
    border-bottom: 1px solid var(--line);
  }
  dt {
    display: grid;
    gap: 3px;
    min-width: 0;
    font-size: var(--text-l);
    font-weight: 600;
  }
  .detail {
    color: var(--faint);
    font-size: var(--text-s);
    font-weight: 400;
  }
  dd {
    flex: none;
    margin: 0;
    font-size: var(--text-l);
    font-weight: 700;
    text-align: right;
  }
</style>
