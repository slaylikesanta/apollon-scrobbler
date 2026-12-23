<!-- Searches the library as you type (after a short pause), on the search page, whose address keeps the query. -->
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

  let form: HTMLFormElement | undefined = $state();

  // The address follows the field, not the other way round: while someone types here, an answer coming back
  // (trimmed, or already a few letters behind) must not rewrite what they typed. The field takes the address
  // only when it is not being typed in (back, forward, a link, the other field), and empties off the search page.
  $effect(() => {
    const q = page.url.searchParams.get("q") ?? "";
    if (!onSearchPage) value = "";
    else if (!form?.contains(document.activeElement)) value = q;
  });

  function search(q: string) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      void goto(searchPath(q.trim() || undefined), { replace: onSearchPage, reset: false });
    }, 250);
  }
</script>

<form bind:this={form} role="search" onsubmit={(e) => (e.preventDefault(), search(value))}>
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
    left: 13px;
    display: flex;
    color: var(--muted);
    pointer-events: none;
  }
  form :global([data-slot="input"]) {
    height: 40px;
    padding: 0 36px 0 38px;
    border-radius: 999px;
    font-size: var(--text-input);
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
    cursor: pointer;
  }
  form :global([data-slot="input-clear"]:hover) {
    background: var(--veil);
    color: var(--ink);
  }
</style>
