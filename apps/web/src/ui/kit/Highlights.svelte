<!--
  Media rows in equal columns (four on a computer, two on a tablet, one on a phone): a picture of 80px
  (round for an artist) and beside it a small uppercase label, the title and a grey detail.
  Each row is a link when it has one.
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Highlight } from "./items.ts";

  let { items }: { items: Highlight[] } = $props();
</script>

<ul>
  {#each items as item (item.label)}
    <li>
      <svelte:element this={item.href ? "a" : "div"} href={item.href} class="row">
        <span class="art">
          <Cover small round={item.lookup.kind === "artist"} lookup={item.lookup} fallback={item.fallback} />
        </span>
        <span class="text">
          <span class="label">{item.label}</span>
          <strong>{item.title}</strong>
          {#if item.detail}<span class="detail num">{item.detail}</span>{/if}
        </span>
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
  @media (max-width: 1199px) {
    ul {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @media (max-width: 599px) {
    ul {
      grid-template-columns: minmax(0, 1fr);
      gap: var(--space-4);
    }
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    min-width: 0;
  }
  .art {
    width: 80px;
    flex: none;
  }
  .text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .label {
    color: var(--muted);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  strong {
    font-size: var(--text-lead);
    font-weight: 600;
    line-height: 1.3;
  }
  a.row:hover strong {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .detail {
    display: -webkit-box;
    overflow: hidden;
    color: var(--faint);
    font-size: var(--text-m);
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
  }
</style>
