<!-- Searches the library as you type (after a short pause), on the search page. -->
<script lang="ts">
  import { Input, InputClear, InputGroup } from "@ui-sdk/svelte/input";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { m } from "../../paraglide/messages.js";
  import { Icon } from "../../ui/kit/index.ts";
  import { searchPath } from "../paths/index.ts";

  let { autofocus = false }: { autofocus?: boolean } = $props();

  const onSearchPage = $derived(page.url.pathname === "/recherche");
  let value = $state(page.url.searchParams.get("q") ?? "");
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Leaving the search page empties the field; coming back fills it from the address.
  $effect(() => {
    value = onSearchPage ? (page.url.searchParams.get("q") ?? "") : "";
  });

  function search(q: string) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      void goto(searchPath(q.trim() || undefined), { replace: onSearchPage, reset: false });
    }, 250);
  }
</script>

<form role="search" onsubmit={(e) => (e.preventDefault(), search(value))}>
  <InputGroup>
    <span class="icon"><Icon name="search" size={18} /></span>
    <Input
      type="search"
      aria-label={m.search_label()}
      placeholder={m.search_placeholder()}
      autocomplete="off"
      {autofocus}
      {value}
      onValueChange={(v: string) => {
        value = v;
        search(v);
      }}
    />
    {#if value}
      <InputClear aria-label={m.search_clear()}><Icon name="close" size={16} /></InputClear>
    {/if}
  </InputGroup>
</form>

<style>
  form :global([data-slot="input-group"]) {
    position: relative;
    display: flex;
    align-items: center;
  }
  .icon {
    position: absolute;
    left: 11px;
    display: flex;
    color: var(--muted);
    pointer-events: none;
  }
  form :global([data-slot="input"]) {
    height: 32px;
    padding: 0 32px 0 34px;
    border-color: transparent;
    border-radius: 999px;
    font-size: var(--text-m);
    background: var(--chip);
  }
  form :global([data-slot="input"]:focus) {
    border-color: var(--line-strong);
    background: var(--hover);
  }
  form :global([data-slot="input"]::-webkit-search-cancel-button) {
    display: none;
  }
  form :global([data-slot="input-clear"]) {
    position: absolute;
    right: 8px;
    display: flex;
    padding: 4px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
  }
</style>
