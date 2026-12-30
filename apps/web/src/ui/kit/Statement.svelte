<!-- A sentence with its figures marked (statement.ts), some of them links. `tag` makes it the page's heading. -->
<script lang="ts">
  import { statementParts } from "./statement.ts";

  let { text, tag = "p" }: { text: string; tag?: "p" | "h2" } = $props();
  const parts = $derived(statementParts(text));
</script>

<svelte:element this={tag} class="mtrl-headline-small quiet num">
  {#each parts as part, i (i)}{#if part.href}<a href={part.href}>{part.text}</a>{:else if part.strong}<strong>{part.text}</strong>{:else}{part.text}{/if}{/each}
</svelte:element>

<style>
  .mtrl-headline-small {
    max-width: 32em;
    text-wrap: pretty;
  }
  strong,
  a:not([class*="mtrl-"]) {
    color: var(--mtrl-sys-color-on-surface);
    font-weight: 500;
  }
</style>
