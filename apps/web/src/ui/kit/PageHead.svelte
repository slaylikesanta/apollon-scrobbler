<!--
  The head of a screen: its title, or a sentence with its figures marked by `strong()`, a line under it, and a
  control beside them (a period). The screen's own name is in the app bar.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Statement from "./Statement.svelte";

  interface Props {
    title?: string;
    statement?: string;
    lead?: string;
    aside?: Snippet;
  }
  let { title, statement, lead, aside }: Props = $props();
</script>

<header>
  <div class="words">
    {#if statement}<Statement text={statement} />
    {:else if title}<h2 class="mtrl-headline-medium">{title}</h2>{/if}
    {#if lead}<p class="mtrl-body-large quiet num">{lead}</p>{/if}
  </div>
  {#if aside}<div class="aside">{@render aside()}</div>{/if}
</header>

<style>
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: start;
    justify-content: space-between;
    gap: var(--mtrl-space-200) var(--mtrl-space-300);
    min-width: 0;
  }
  .words {
    display: grid;
    flex: 1 1 320px;
    gap: var(--mtrl-space-100);
    min-width: 0;
  }
  p {
    max-width: 60ch;
  }
</style>
