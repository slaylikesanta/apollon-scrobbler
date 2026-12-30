<!-- One setting: its name and what it does, its control at the end of the line, or under them when `stacked`. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    help?: string;
    stacked?: boolean;
    children: Snippet;
  }
  let { label, help, stacked = false, children }: Props = $props();
</script>

<div class={["row", { stacked }]}>
  <div class="text">
    <h3 class="mtrl-body-large">{label}</h3>
    {#if help}<p class="mtrl-body-medium quiet">{help}</p>{/if}
  </div>
  <div class="control">{@render children()}</div>
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mtrl-space-200) var(--mtrl-space-300);
    min-height: 56px;
  }
  .stacked {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    justify-content: stretch;
  }
  .text {
    min-width: 0;
  }
  .control {
    flex: none;
  }
  .stacked .control {
    display: grid;
    min-width: 0;
  }
</style>
