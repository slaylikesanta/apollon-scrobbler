<!--
  One choice in a compact dropdown (a ui-sdk Select): periods, years, views, languages. The trigger
  shows the choice and a chevron that turns when open; the list ticks it and opens under the trigger,
  their right edges in line, like every menu here. Picking one navigates to
  `href(value)`, or calls `onchange` for a choice kept on the page.
-->
<script lang="ts">
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectItemIndicator,
    SelectItemText,
    SelectList,
    SelectTrigger,
    SelectValue,
  } from "@ui-sdk/svelte/select";
  import { goto } from "$app/navigation";
  import Icon from "./Icon.svelte";

  interface Props {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    href?: (value: string) => string;
    onchange?: (value: string) => void;
  }
  let { label, value, options, href, onchange }: Props = $props();

  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
</script>

<div class="period">
  <Select
    {value}
    itemToLabel={labelOf}
    presentation="popover"
    onValueChange={(v: string | null) => {
      if (!v || v === value) return;
      if (href) void goto(href(v), { reset: false });
      else onchange?.(v);
    }}
  >
    <SelectTrigger aria-label={label}>
      <SelectValue />
      <span class="chevron"><Icon name="chevron-down" size={14} /></span>
    </SelectTrigger>
    <SelectContent align="end">
      <SelectList>
        {#each options as option (option.value)}
          <SelectItem value={option.value} label={option.label}>
            <SelectItemText>{option.label}</SelectItemText>
            <SelectItemIndicator><Icon name="check" size={14} /></SelectItemIndicator>
          </SelectItem>
        {/each}
      </SelectList>
    </SelectContent>
  </Select>
</div>

<style>
  .period {
    display: inline-flex;
  }
  .period :global([data-slot="select-trigger"]) {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 32px;
    padding: 0 12px 0 14px;
    border: 0;
    border-radius: 999px;
    background: var(--field);
    color: var(--ink);
    font: inherit;
    font-size: var(--text-m);
    font-weight: 600;
    white-space: nowrap;
    transition: background-color 120ms;
  }
  .period :global([data-slot="select-trigger"]:hover) {
    background: var(--field-hover);
  }
  .period :global([data-slot="select-trigger"][aria-expanded="true"]),
  .period :global([data-slot="select-trigger"][data-open]) {
    background: var(--field-focus);
  }
  .chevron {
    display: inline-flex;
    color: var(--muted);
    transition: transform 160ms;
  }
  .period :global([data-slot="select-trigger"][aria-expanded="true"] .chevron) {
    transform: rotate(180deg);
  }
</style>
