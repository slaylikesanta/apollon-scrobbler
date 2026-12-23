<!--
  The sentence a page opens with: large, the words in grey and the figures in ink (statement.ts).
  `tag` makes it the page's h1 where it is the title.
-->
<script lang="ts">
  import { statementParts } from "./statement.ts";

  let { text, tag = "p" }: { text: string; tag?: "p" | "h1" } = $props();
  const parts = $derived(statementParts(text));
</script>

<svelte:element this={tag} class="statement num">
  {#each parts as part, i (i)}{#if part.href}<a href={part.href}>{part.text}</a>{:else if part.strong}<strong>{part.text}</strong>{:else}{part.text}{/if}{/each}
</svelte:element>

<style>
  .statement {
    max-width: 22em;
    color: var(--muted);
    font-size: var(--text-statement);
    font-weight: 600;
    line-height: 1.15;
    letter-spacing: -0.03em;
    text-wrap: balance;
  }
  strong,
  a {
    color: var(--ink);
    font-weight: 700;
  }
  a:hover {
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 0.12em;
  }
</style>
