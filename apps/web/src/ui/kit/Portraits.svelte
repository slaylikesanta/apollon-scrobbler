<!--
  A ranking as tall photos: the rank large in the corner, the name and its figure over the foot of
  the picture. Five across on a computer; the rest, and every one on a phone, scroll in from the edge.
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Item } from "./items.ts";

  let { items }: { items: Item[] } = $props();
</script>

<ol data-carousel>
  {#each items as item, i (item.title + i)}
    <li>
      <a href={item.href}>
        <Cover lookup={item.lookup} mbid={item.mbid} radius="var(--radius-l)" />
        <span class="rank num">{i + 1}</span>
        <span class="text">
          <span class="title">{item.title}</span>
          {#if item.detail}<span class="detail num">{item.detail}</span>{/if}
        </span>
      </a>
    </li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: min(62vw, 240px);
    gap: var(--space-3);
    margin: 0 calc(-1 * var(--page-x));
    padding: 0 var(--page-x);
    list-style: none;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scroll-padding: 0 var(--page-x);
    scrollbar-width: none;
  }
  ol::-webkit-scrollbar {
    display: none;
  }
  @media (min-width: 1024px) {
    ol {
      grid-auto-columns: calc((100% - 4 * var(--space-4)) / 5);
      gap: var(--space-4);
      /* The row ends with the column: what does not fit comes with the arrows. */
      margin: 0;
      padding: 0;
      scroll-padding: 0;
    }
  }
  li {
    min-width: 0;
    scroll-snap-align: start;
  }
  a {
    position: relative;
    display: block;
    overflow: hidden;
    border-radius: var(--radius-l);
  }
  a :global(.cover) {
    aspect-ratio: 4 / 5;
    transition: scale 300ms;
  }
  a:hover :global(.cover) {
    scale: 1.03;
  }
  /* The shade that keeps the rank and the name readable on any photo. */
  a::after {
    content: "";
    position: absolute;
    inset: 0;
    background: var(--scrim);
    pointer-events: none;
  }
  .rank,
  .text {
    position: absolute;
    z-index: 1;
    left: var(--space-4);
  }
  .rank {
    top: var(--space-3);
    font-size: var(--text-hero);
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.04em;
  }
  .text {
    right: var(--space-4);
    bottom: var(--space-4);
    display: grid;
    gap: 2px;
  }
  .title {
    overflow: hidden;
    font-size: var(--text-lead);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.01em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    color: var(--ink-soft);
    font-size: var(--text-s);
  }
  @media (prefers-reduced-motion: reduce) {
    a :global(.cover) {
      transition: none;
    }
  }
</style>
