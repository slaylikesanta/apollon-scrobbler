<!-- One choice among a few in Material's Select (the language). -->
<script lang="ts">
  import { Select, SelectOption } from "material/svelte";

  interface Props {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onchange: (value: string) => void;
  }
  let { label, value, options, onchange }: Props = $props();

  function choose(next: string | null) {
    if (next && next !== value) onchange(next);
  }
</script>

<Select
  variant="outlined"
  {label}
  {value}
  onchange={(event: CustomEvent<{ value: string }>) => choose(event.detail.value)}
>
  {#each options as option (option.value)}
    <SelectOption value={option.value}>{option.label}</SelectOption>
  {/each}
</Select>
