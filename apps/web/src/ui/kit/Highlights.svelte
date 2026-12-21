<!--
  Media cards in one row (two by two on a phone): the picture on top, round for an artist, then a small
  uppercase label, the title on up to two lines and a grey detail. Each card is a link when it has one.
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Highlight } from "./items.ts";

  let { items }: { items: Highlight[] } = $props();
</script>

<ul>
  {#each items as item (item.label)}
    <li>
      <svelte:element this={item.href ? "a" : "div"} href={item.href} class="card">
        <Cover
          round={item.lookup.kind === "artist"}
          lookup={item.lookup}
          fallback={item.fallback}
          radius="var(--radius-m)"
        />
        <span class="label">{item.label}</span>
        <strong>{item.title}</strong>
        {#if item.detail}<span class="detail num">{item.detail}</span>{/if}
      </svelte:element>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-5);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  @media (max-width: 699px) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-5) var(--space-4);
    }
  }
  .card {
    display: grid;
    align-content: start;
    gap: 2px;
    min-width: 0;
  }
  .card :global(.cover) {
    margin-bottom: var(--space-3);
    transition: opacity 120ms;
  }
  a.card:hover :global(.cover) {
    opacity: 0.85;
  }
  .label {
    color: var(--muted);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  strong {
    display: -webkit-box;
    overflow: hidden;
    font-size: var(--text-lead);
    font-weight: 600;
    line-height: 1.3;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
  .detail {
    overflow: hidden;
    color: var(--faint);
    font-size: var(--text-m);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
