<!-- Sleeves in a grid (albums): the cover, then the title, the artist and a figure. -->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Item } from "./items.ts";

  let { items, ranked = false }: { items: Item[]; ranked?: boolean } = $props();
</script>

<ol>
  {#each items as item, i (item.title + (item.subtitle ?? "") + i)}
    <li>
      <a href={item.href}>
        <Cover lookup={item.lookup} mbid={item.mbid} youtube={item.youtube} radius="var(--radius-m)" />
        <strong>{#if ranked}<span class="num">{i + 1}.&nbsp;</span>{/if}{item.title}</strong>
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
    grid-template-columns: repeat(auto-fill, minmax(min(140px, 42vw), 1fr));
    gap: var(--space-5) var(--space-4);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    align-content: start;
    min-width: 0;
  }
  a {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  a:hover strong {
    text-decoration: underline;
  }
  strong,
  .sub,
  .detail {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  strong {
    font-size: var(--text-l);
    font-weight: 600;
  }
  strong span {
    color: var(--muted);
  }
  .sub,
  .detail {
    font-size: var(--text-m);
    color: var(--muted);
  }
  a.sub:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .detail {
    color: var(--faint);
  }
</style>
