<!--
  The head of a plain page (a list, a ranking): its title large, a grey figure after it when there is one,
  a grey line under it, and an optional control on the right (a period).
-->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title: string;
    /** A grey figure right after the title ("· 42"). */
    count?: string;
    lead?: string;
    aside?: Snippet;
  }
  let { title, count, lead, aside }: Props = $props();
</script>

<header>
  <div class="titles">
    <h1>{title}{#if count}<span class="num">{count}</span>{/if}</h1>
    {#if lead}<p class="num">{lead}</p>{/if}
  </div>
  {#if aside}<div class="aside">{@render aside()}</div>{/if}
</header>

<style>
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--space-3) var(--space-5);
    min-width: 0;
  }
  .titles {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  h1 {
    font-size: var(--text-statement);
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.03em;
  }
  h1 span {
    margin-left: 0.3em;
    color: var(--faint);
  }
  p {
    max-width: 60ch;
    color: var(--muted);
    font-size: var(--text-lead);
    text-wrap: pretty;
  }
  .aside {
    flex: none;
    padding-top: var(--space-2);
  }
</style>
