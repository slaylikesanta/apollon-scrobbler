<!-- A value to paste elsewhere (server address, a new key), with a copy button that says when it worked. -->
<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { m } from "../../paraglide/messages.js";

  let { value }: { value: string } = $props();
  let copied = $state(false);

  async function copy() {
    await navigator.clipboard.writeText(value);
    copied = true;
    setTimeout(() => (copied = false), 1600);
  }
</script>

<span class="copy">
  <code>{value}</code>
  <Button type="button" data-variant="quiet" onclick={copy}>{copied ? m.copied() : m.copy()}</Button>
</span>

<style>
  .copy {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    max-width: 100%;
  }
  code {
    overflow: hidden;
    min-width: 0;
    padding: 7px 12px;
    border-radius: var(--radius-m);
    background: var(--chip);
    font-family: ui-monospace, "SF Mono", Menlo, monospace;
    font-size: var(--text-s);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
