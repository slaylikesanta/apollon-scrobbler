<!--
  The head of a screen: its title, or a sentence with its figures marked by `strong()`, and a line under it. The
  screen's own name is in the app bar, or in the rail.
-->
<script lang="ts">
  import Statement from "./Statement.svelte";

  let { title, statement, lead }: { title?: string; statement?: string; lead?: string } = $props();
</script>

<header>
  {#if statement}<Statement text={statement} />
  {:else if title}<h2 class="mtrl-headline-medium">{title}</h2>{/if}
  {#if lead}<p class="mtrl-body-large quiet num">{lead}</p>{/if}
</header>

<style>
  header {
    display: grid;
    gap: var(--mtrl-space-100);
    min-width: 0;
  }
  p {
    max-width: 60ch;
  }
</style>
