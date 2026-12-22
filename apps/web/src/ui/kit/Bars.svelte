<!--
  The one chart of the site: a column per value, the highest in the accent, the others grey.
  Above it, the value of the column under the pointer or the finger (the highest one at rest).
  Labels under every `labelEvery`-th column.
-->
<script lang="ts">
  import type { Bar } from "./items.ts";

  let { bars, height = 140, labelEvery = 1 }: { bars: Bar[]; height?: number; labelEvery?: number } =
    $props();
  const max = $derived(Math.max(1, ...bars.map((b) => b.value)));
  let active: number | null = $state(null);
  /** The column under the pointer or the finger. */
  function point(event: PointerEvent) {
    const col = (event.target as Element).closest<HTMLElement>("[data-index]");
    if (col) active = Number(col.dataset["index"]);
  }
  const shown = $derived(
    active !== null ? bars[active] : bars.find((b) => b.highlight),
  );
</script>

<div class="chart">
  <p class="readout num" aria-live="polite">{shown?.title ?? " "}</p>
  <div
    class="bars"
    role="img"
    aria-label={bars.map((b) => b.title ?? `${b.label} ${b.value}`).join(", ")}
    style:height="{height}px"
    style:grid-template-columns="repeat({bars.length}, minmax(0, 1fr))"
    onpointermove={point}
    onpointerdown={point}
    onpointerleave={() => (active = null)}
  >
    {#each bars as bar, i (i)}
      <span class={["col", { on: active === i }]} data-index={i}>
        <span
          class={["bar", { highlight: bar.highlight }]}
          style:height="{Math.max(bar.value > 0 ? 2 : 0, (bar.value / max) * 100)}%"
        ></span>
      </span>
    {/each}
  </div>
  <div class="labels" aria-hidden="true" style:grid-template-columns="repeat({bars.length}, minmax(0, 1fr))">
    {#each bars as bar, i (i)}
      <span class={{ on: active === i || (active === null && bar.highlight) }}>{i % labelEvery === 0 ? bar.label : ""}</span>
    {/each}
  </div>
</div>

<style>
  .chart {
    display: grid;
    gap: 8px;
  }
  .readout {
    min-height: 1.4em;
    color: var(--ink);
    font-size: var(--text-m);
    font-weight: 600;
  }
  .bars,
  .labels {
    display: grid;
    gap: 4px;
  }
  .col {
    display: flex;
    align-items: flex-end;
    height: 100%;
    cursor: default;
  }
  .bar {
    width: 100%;
    border-radius: 2px 2px 0 0;
    background: var(--bar);
    transition: background-color 120ms;
  }
  .col.on .bar {
    background: var(--bar-on);
  }
  .bar.highlight,
  .col.on .bar.highlight {
    background: var(--accent);
  }
  .labels span {
    overflow: hidden;
    color: var(--faint);
    font-size: var(--text-label);
    text-align: center;
    white-space: nowrap;
  }
  .labels span.on {
    color: var(--ink);
  }
</style>
