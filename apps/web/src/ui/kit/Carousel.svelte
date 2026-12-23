<!--
  A horizontal row that scrolls: square covers (albums, tracks) or round photos (artists), the name under
  each, then a muted line and small uppercase badges.
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Item } from "./items.ts";

  interface Props {
    items: Item[];
    /** Round artist photos, names centred. */
    round?: boolean;
    /** "1", "2"… before each name. */
    ranked?: boolean;
  }
  let { items, round = false, ranked = false }: Props = $props();
</script>

<ol class={{ round }} data-carousel>
  {#each items as item, i (item.title + (item.subtitle ?? "") + i)}
    <li>
      <a href={item.href} class="art">
        <Cover
          lookup={item.lookup}
          mbid={item.mbid}
          youtube={item.youtube}
          {round}
          radius="var(--radius-m)"
        />
      </a>
      <a href={item.href} class="title">
        {#if ranked}<span class="rank num">{i + 1}</span>{/if}{item.title}
      </a>
      {#if item.subtitle}
        {#if item.subtitleHref}<a class="sub" href={item.subtitleHref}>{item.subtitle}</a>
        {:else}<span class="sub">{item.subtitle}</span>{/if}
      {/if}
      {#if item.detail}<span class="detail num">{item.detail}</span>{/if}
    </li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 148px;
    gap: 12px;
    margin: 0 calc(-1 * var(--page-x));
    padding: 0 var(--page-x) var(--space-1);
    list-style: none;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    scroll-padding: 0 var(--page-x);
    scrollbar-width: none;
  }
  ol::-webkit-scrollbar {
    display: none;
  }
  /* Five across on a computer; the rest scroll in from the edge. */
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
    display: grid;
    align-content: start;
    min-width: 0;
    scroll-snap-align: start;
  }
  .art {
    margin-bottom: var(--space-3);
  }
  .art:hover {
    opacity: 0.85;
  }
  .title,
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    font-size: var(--text-l);
    font-weight: 600;
    line-height: 1.35;
  }
  .title:hover,
  a.sub:hover {
    text-decoration: underline;
  }
  .rank {
    margin-right: 6px;
    color: var(--faint);
  }
  .sub {
    color: var(--muted);
    font-size: var(--text-s);
    line-height: 1.4;
  }
  .detail {
    margin-top: 2px;
    color: var(--faint);
    font-size: var(--text-s);
  }
  .round li {
    text-align: center;
  }
</style>
