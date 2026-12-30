<!-- Searches the library as you type (after a short pause), on the search page, whose address keeps the query. -->
<script lang="ts">
  import { TextField } from "material/svelte";
  import { onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { m } from "../../paraglide/messages.js";
  import { iconMarkup } from "../../ui/kit/index.ts";
  import { searchPath } from "../paths/index.ts";

  let value = $state(page.url.searchParams.get("q") ?? "");
  let timer: ReturnType<typeof setTimeout> | undefined;
  let form: HTMLFormElement | undefined = $state();

  // The address follows the field, not the other way round: while someone types here, an answer coming back
  // (trimmed, or already a few letters behind) must not rewrite what they typed. The field takes the address
  // only when it is not being typed in (back, forward, a link).
  $effect(() => {
    const q = page.url.searchParams.get("q") ?? "";
    if (!form?.contains(document.activeElement)) value = q;
  });

  // Coming here to search: the field is ready to type in.
  onMount(() => {
    if (!value) form?.querySelector<HTMLElement>("m-text-field")?.focus();
  });

  function search(q: string) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      void goto(searchPath(q.trim() || undefined), { replace: true, reset: false });
    }, 250);
  }
  function type(next: string) {
    value = next;
    search(next);
  }
</script>

<form bind:this={form} role="search" onsubmit={(e) => (e.preventDefault(), search(value))}>
  <TextField
    variant="outlined"
    type="search"
    label={m.search_label()}
    placeholder={m.search_placeholder()}
    autocomplete="off"
    enterkeyhint="search"
    leadingIcon={iconMarkup("search")}
    trailingIcon={value ? iconMarkup("close") : undefined}
    trailingIconLabel={value ? m.search_clear() : undefined}
    {value}
    oninput={(event: CustomEvent<{ value: string }>) => type(event.detail.value)}
    ontrailing={() => type("")}
  />
</form>

<style>
  form {
    display: grid;
    max-width: 720px;
  }
</style>
