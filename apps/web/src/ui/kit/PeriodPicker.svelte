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
</style>
