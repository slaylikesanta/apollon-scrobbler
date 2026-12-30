<!-- What a list says when it has nothing to show. -->
<script lang="ts">
  import type { Snippet } from "svelte";

  let { children }: { children: Snippet } = $props();
</script>

<div class="mtrl-card mtrl-card--outlined"><div class="mtrl-body-large quiet">{@render children()}</div></div>

<style>
  .mtrl-body-large {
    padding: var(--mtrl-space-300);
  }
</style>
