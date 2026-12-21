<!-- One choice among a few periods (or years): a ui-sdk segmented control that navigates on change. -->
<script lang="ts">
  import {
    SegmentedControl,
    SegmentedControlIndicator,
    SegmentedControlItem,
  } from "@ui-sdk/svelte/segmented-control";
  import { goto } from "$app/navigation";

  interface Props {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    href: (value: string) => string;
  }
  let { label, value, options, href }: Props = $props();
</script>

<div class="scroller">
  <SegmentedControl
    aria-label={label}
    {value}
    onValueChange={(v: string | null) => {
      if (v && v !== value) void goto(href(v), { reset: false });
    }}
  >
    <SegmentedControlIndicator />
    {#each options as option (option.value)}
      <SegmentedControlItem value={option.value}>{option.label}</SegmentedControlItem>
    {/each}
  </SegmentedControl>
</div>

<style>
  .scroller {
    max-width: calc(100% + 2 * var(--page-x));
    margin: 0 calc(-1 * var(--page-x));
    padding: 0 var(--page-x);
    overflow-x: auto;
    scrollbar-width: none;
  }
  /* Separate chips: the chosen one white, the others dark grey. */
  .scroller :global([data-slot="segmented-control"]) {
    display: inline-flex;
    gap: 8px;
  }
  .scroller :global([data-slot="segmented-control-indicator"]) {
    display: none;
  }
  .scroller :global([data-slot="segmented-control-item"]) {
    height: 30px;
    padding: 0 14px;
    border: 0;
    border-radius: 999px;
    background: var(--chip);
    color: var(--ink);
    font-size: var(--text-s);
    font-weight: 600;
    white-space: nowrap;
  }
  .scroller :global([data-slot="segmented-control-item"][data-checked]) {
    background: var(--ink);
    color: #000;
  }
  .scroller :global([data-slot="segmented-control-item"]:not([data-checked]):hover) {
    background: var(--hover);
  }
</style>
