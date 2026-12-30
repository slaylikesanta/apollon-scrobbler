<!--
  One choice in Material's Select: periods, languages. Picking one navigates to `href(value)`, or calls
  `onchange` for a choice kept on the page.
-->
<script lang="ts">
  import { Select, SelectOption } from "material/svelte";
  import { goto } from "$app/navigation";

  interface Props {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    href?: (value: string) => string;
    onchange?: (value: string) => void;
  }
  let { label, value, options, href, onchange }: Props = $props();

  function choose(next: string | null) {
    if (!next || next === value) return;
    if (href) void goto(href(next), { reset: false });
    else onchange?.(next);
  }
</script>

<Select variant="outlined" {label} {value} onchange={(event: CustomEvent<{ value: string }>) => choose(event.detail.value)}>
  {#each options as option (option.value)}
    <SelectOption value={option.value}>{option.label}</SelectOption>
  {/each}
</Select>
