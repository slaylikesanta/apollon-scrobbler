<!--
  The one chart of the site: a column per value, the highest in the primary colour, the others in its container's.
  Above it, the value of the column under the mouse, or of the one last clicked or tapped (the highest one at rest).
  Labels under every `labelEvery`-th column, centred and cut to its width; with `ticks`, the labels the
  caller left are written in full from their column's left edge, like the marks of an axis (the last
  column's ends at the chart's right edge), over a baseline that shows the empty columns; its columns
  keep a width worth looking at, so a long chart slides sideways on a narrow screen, opened around its highest column.
-->
<script lang="ts">
  import type { Bar } from "./items.ts";

  let {
    bars,
    height = 140,
    labelEvery = 1,
    ticks = false,
  }: { bars: Bar[]; height?: number; labelEvery?: number; ticks?: boolean } = $props();
  /** With `ticks`, the least a column is wide: past the screen's width, the chart slides. */
  const COLUMN = 18;
  const GAP = 4;
  const minWidth = $derived(ticks ? bars.length * COLUMN + (bars.length - 1) * GAP : 0);
  let scroller: HTMLElement | undefined = $state();
  $effect(() => {
    if (!scroller || !minWidth) return;
    const peak = Math.max(0, bars.findIndex((b) => b.highlight));
    scroller.scrollLeft = (peak + 0.5) * (COLUMN + GAP) - scroller.clientWidth / 2;
  });
  const max = $derived(Math.max(1, ...bars.map((b) => b.value)));
  /** The column under the mouse, and the one chosen by a click or a tap: it stays until another is, or itself again. */
  let hovered: number | null = $state(null);
  let chosen: number | null = $state(null);
  const active = $derived(hovered ?? chosen);
  const column = (event: Event) => {
    const col = (event.target as Element).closest<HTMLElement>("[data-index]");
    return col ? Number(col.dataset["index"]) : null;
  };
  /** Only a mouse hovers: a finger passing over the chart is scrolling. */
  function hover(event: PointerEvent) {
    if (event.pointerType === "mouse") hovered = column(event);
  }
  function choose(event: MouseEvent) {
    const i = column(event);
    if (i !== null) chosen = chosen === i ? null : i;
  }
  const shown = $derived(active !== null ? bars[active] : bars.find((b) => b.highlight));
</script>

<div class={["chart", { ticks }]}>
  <p class="readout mtrl-title-medium num" aria-live="polite">{shown?.title ?? " "}</p>
  <div class="scroll" bind:this={scroller}>
  <div class="track" style:min-width="{minWidth}px">
  <!-- A pointer's shortcut: the same values are read out in the label. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <div
    class="bars"
    role="img"
    aria-label={bars.map((b) => b.title ?? `${b.label} ${b.value}`).join(", ")}
    style:height="{height}px"
    style:grid-template-columns="repeat({bars.length}, minmax(0, 1fr))"
    onpointermove={hover}
    onpointerleave={() => (hovered = null)}
    onclick={choose}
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
  <div class="labels mtrl-label-small" aria-hidden="true" style:grid-template-columns="repeat({bars.length}, minmax(0, 1fr))">
    {#each bars as bar, i (i)}
      <span class={{ on: !ticks && (active === i || (active === null && bar.highlight)) }}>{i % labelEvery === 0 ? bar.label : ""}</span>
    {/each}
  </div>
  </div>
  </div>
</div>

<style>
  .chart {
    display: grid;
    gap: 8px;
  }
  .readout {
    min-height: 1.4em;
  }
  .bars,
  .labels {
    display: grid;
    gap: 4px;
  }
  .scroll {
    overflow-x: auto;
    scrollbar-width: none;
  }
  .track {
    display: grid;
    gap: 8px;
  }
  .col {
    display: flex;
    align-items: flex-end;
    height: 100%;
    cursor: pointer;
  }
  .bar {
    width: 100%;
    border-radius: var(--mtrl-sys-shape-corner-extra-small) var(--mtrl-sys-shape-corner-extra-small) 0 0;
    background: var(--mtrl-sys-color-primary-container);
  }
  .col.on .bar {
    background: var(--mtrl-sys-color-secondary);
  }
  .bar.highlight,
  .col.on .bar.highlight {
    background: var(--mtrl-sys-color-primary);
  }
  .labels span {
    overflow: hidden;
    color: var(--mtrl-sys-color-on-surface-variant);
    text-align: center;
    white-space: nowrap;
  }
  .ticks .labels span {
    overflow: visible;
    text-align: left;
  }
  .ticks .labels span:last-child:not(:first-child) {
    display: flex;
    justify-content: flex-end;
  }
  .ticks .bars {
    border-bottom: 1px solid var(--mtrl-sys-color-outline-variant);
  }
  .labels span.on {
    color: var(--mtrl-sys-color-on-surface);
  }
</style>
