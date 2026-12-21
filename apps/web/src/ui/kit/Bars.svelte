<!-- A column chart: one bar per value, labels under every `labelEvery`-th bar, highlighted bars in the accent. -->
<script lang="ts">
  import type { Bar } from "./items.ts";

  let { bars, height = 140, labelEvery = 1 }: { bars: Bar[]; height?: number; labelEvery?: number } =
    $props();
  const max = $derived(Math.max(1, ...bars.map((b) => b.value)));
</script>

<div class="chart" role="img" aria-label={bars.map((b) => b.title ?? `${b.label} ${b.value}`).join(", ")}>
  <div class="bars" style:height="{height}px" style:grid-template-columns="repeat({bars.length}, 1fr)">
    {#each bars as bar, i (i)}
      <span class="col" title={bar.title}>
        <span
          class={["bar", { highlight: bar.highlight }]}
          style:height="{Math.max(bar.value > 0 ? 2 : 0, (bar.value / max) * 100)}%"
        ></span>
      </span>
    {/each}
  </div>
  <div class="labels" style:grid-template-columns="repeat({bars.length}, 1fr)">
    {#each bars as bar, i (i)}
      <span>{i % labelEvery === 0 ? bar.label : ""}</span>
    {/each}
  </div>
</div>

<style>
  .chart {
    display: grid;
    gap: 6px;
  }
  .bars,
  .labels {
    display: grid;
    gap: 3px;
  }
  .col {
    display: flex;
    align-items: flex-end;
    height: 100%;
  }
  .bar {
    width: 100%;
    border-radius: 3px 3px 1px 1px;
    background: var(--line-strong);
    transition: background 150ms;
  }
  .col:hover .bar {
    background: var(--muted);
  }
  .bar.highlight {
    background: var(--accent);
  }
  .labels span {
    overflow: hidden;
    font-size: 11px;
    color: var(--faint);
    text-align: center;
    white-space: nowrap;
  }
</style>
