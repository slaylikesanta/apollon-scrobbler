<!-- One setting: what it is (and a line of help) on the left, its control on the right. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    label: string;
    help?: string;
    /** Stack the control under the text (forms, long values). */
    stacked?: boolean;
    children?: Snippet;
  }
  let { label, help, stacked = false, children }: Props = $props();
</script>

<div class={["row", { stacked }]}>
  <div class="text">
    <span class="label">{label}</span>
    {#if help}<span class="help">{help}</span>{/if}
  </div>
  {#if children}<div class="control">{@render children()}</div>{/if}
</div>

<style>
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    min-height: 64px;
    padding: 14px 0;
    border-bottom: 1px solid var(--line-row);
  }
  .stacked {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--space-3);
  }
  .text {
    flex: 1 1 auto;
    display: grid;
    gap: 3px;
    min-width: 0;
  }
  .label {
    font-size: var(--text-l);
    font-weight: 600;
  }
  .help {
    max-width: 56ch;
    color: var(--muted);
    font-size: var(--text-m);
    line-height: 1.45;
  }
  .control {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    flex: 0 0 auto;
  }
  .stacked .control {
    flex: initial;
    width: 100%;
    min-width: 0;
  }
</style>
