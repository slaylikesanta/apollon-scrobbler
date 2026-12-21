<!-- A quiet message where a list has nothing to show. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

<p>{@render children()}</p>

<style>
  p {
    padding: var(--space-5);
    border-radius: var(--radius-m);
    background: var(--surface);
    color: var(--muted);
    text-align: center;
  }
</style>
