<!-- A dense ranked list (tracks, artists): rank, small cover, title over subtitle, figure on the right. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { Cover } from "../cover/index.ts";
  import type { Item } from "./items.ts";

  interface Props {
    items: Item[];
    ranked?: boolean;
    round?: boolean;
    /** Something at the end of each row (a menu), by index. */
    trailing?: Snippet<[number]>;
    /** The row of the item being shown elsewhere on the page. */
    current?: number;
  }
  let { items, ranked = false, round = false, trailing, current }: Props = $props();
</script>

<ol class={{ ranked }}>
  {#each items as item, i (item.title + (item.subtitle ?? "") + i)}
    <li aria-current={i === current ? "true" : undefined}>
      {#if ranked}<span class="rank num">{i + 1}</span>{/if}
      <span class="art"
        ><Cover small {round} lookup={item.lookup} mbid={item.mbid} youtube={item.youtube} /></span
      >
      <span class="text">
        {#if item.href}<a class="title" href={item.href}>{item.title}</a>
        {:else}<span class="title">{item.title}</span>{/if}
        {#if item.subtitle}
          {#if item.subtitleHref}<a class="sub" href={item.subtitleHref}>{item.subtitle}</a>
          {:else}<span class="sub">{item.subtitle}</span>{/if}
        {/if}
      </span>
      {#if item.detail}<span class="detail num">{item.detail}</span>{/if}
      {#if trailing}{@render trailing(i)}{/if}
    </li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    margin: 0 calc(-1 * var(--space-2));
    padding: 0;
    list-style: none;
  }
  li {
    position: relative;
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr) auto auto;
    align-items: center;
    gap: var(--space-3);
    padding: 5px var(--space-2);
    border-radius: var(--radius-s);
  }
  .ranked li {
    grid-template-columns: 22px 40px minmax(0, 1fr) auto auto;
  }
  li:hover {
    background: var(--raised);
  }
  li[aria-current="true"] {
    background: var(--hover);
  }
  .rank {
    color: var(--faint);
    font-size: var(--text-m);
    text-align: right;
  }
  .art {
    width: 40px;
  }
  .text {
    display: grid;
    min-width: 0;
  }
  .title,
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    font-size: var(--text-m);
    font-weight: 600;
  }
  .sub {
    font-size: var(--text-s);
    color: var(--muted);
  }
  a.title:hover,
  a.sub:hover {
    text-decoration: underline;
  }
  a.sub:hover {
    color: var(--ink);
  }
  .detail {
    font-size: var(--text-s);
    color: var(--muted);
    white-space: nowrap;
  }
  li > :global(:last-child:not(.detail):not(.text)) {
    justify-self: end;
  }
</style>
