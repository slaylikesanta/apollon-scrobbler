<!--
  The head of a plain page (a list, a ranking), in the same order as the pages that open with a sentence:
  a small grey line naming the page (with a control at its right when there is one: a period), then the
  title large, or a sentence whose figures stand out, then a grey line.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Statement from "./Statement.svelte";

  interface Props {
    /** The page's name, small and grey above the title. */
    kind?: string;
    title?: string;
    /** In place of the title: a sentence with its figures marked by `strong()`. */
    statement?: string;
    /** A grey figure right after the title ("· 42"). */
    count?: string;
    lead?: string;
    aside?: Snippet;
  }
  let { kind, title, statement, count, lead, aside }: Props = $props();
</script>

<header>
  {#if kind || aside}
    <div class="topline">
      <span class="kind">{kind}</span>
      {#if aside}{@render aside()}{/if}
    </div>
  {/if}
  {#if statement}
    <Statement tag="h1" text={statement} />
  {:else if title}
    <h1>{title}{#if count}<span class="num">{count}</span>{/if}</h1>
  {/if}
  {#if lead}<p class="num">{lead}</p>{/if}
</header>

<style>
  header {
    display: grid;
    gap: var(--space-3);
    min-width: 0;
  }
  .topline {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: 32px;
  }
  .kind {
    color: var(--faint);
    font-size: var(--text-s);
  }
  h1 {
    font-size: var(--text-statement);
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.03em;
    overflow-wrap: anywhere;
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
</style>
