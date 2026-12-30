<!-- The views of one screen (rankings, years) as Material's tabs; choosing one goes to its address. -->
<script lang="ts">
  import { Tabs as MaterialTabs, Tab as MaterialTab } from "material/svelte";
  import { goto } from "$app/navigation";
  import type { Tab } from "./items.ts";

  interface Props {
    label: string;
    tabs: Tab[];
    /** Primary for a screen's main views, secondary for a choice within one. */
    variant?: "primary" | "secondary";
  }
  let { label, tabs, variant = "secondary" }: Props = $props();

  // Tabs go by their label: their addresses change with the period, the choice does not.
  const current = $derived(tabs.find((t) => t.current)?.label);
  function choose(chosen: string | null) {
    const tab = tabs.find((t) => t.label === chosen);
    if (tab && !tab.current) void goto(tab.href, { reset: false });
  }
</script>

<MaterialTabs
  {variant}
  scrollable={tabs.length > 5}
  ariaLabel={label}
  value={current}
  onchange={(event: CustomEvent<{ value: string }>) => choose(event.detail.value)}
>
  {#each tabs as tab (tab.href)}<MaterialTab value={tab.label}>{tab.label}</MaterialTab>{/each}
</MaterialTabs>
