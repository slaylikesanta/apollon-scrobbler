<!--
  A value to paste elsewhere (server address, a new key): a read-only field like every other field,
  taking the width the row leaves, and a copy button that says when it worked.
-->
<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { Input } from "@ui-sdk/svelte/input";
  import { m } from "../../paraglide/messages.js";

  let { value, label }: { value: string; label: string } = $props();
  let copied = $state(false);

  async function copy() {
    await navigator.clipboard.writeText(value);
    copied = true;
    setTimeout(() => (copied = false), 1600);
  }
</script>

<span class="copy">
  <Input readonly {value} aria-label={label} onfocus={(e: FocusEvent) => (e.currentTarget as HTMLInputElement).select()} />
  <Button type="button" data-variant="quiet" onclick={copy}>{copied ? m.copied() : m.copy()}</Button>
</span>

<style>
  .copy {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
  }
  .copy :global([data-slot="input"]) {
    flex: 1;
    min-width: 0;
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: var(--text-m);
  }
  .copy :global([data-slot="button"]) {
    flex: none;
    height: 44px;
  }
</style>
