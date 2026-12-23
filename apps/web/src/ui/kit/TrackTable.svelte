<!--
  A numbered table (top tracks, an album's tracks): small grey column heads, a small square cover,
  the title over its artist, a middle column (album) on wide screens, the figure at the end.
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import { type Item, rankWidth } from "./items.ts";

  interface Props {
    items: Item[];
    title: string;
    /** Head of the middle column; no middle column without it. */
    extra?: string;
    value: string;
    /** No covers (an album's own tracks). */
    bare?: boolean;
    /** Round pictures (artists). */
    round?: boolean;
  }
  let { items, title, extra, value, bare = false, round = false }: Props = $props();

  // The last column is as wide as its longest figure (or its head), so a short count leaves the room to the titles.
  const valueChars = $derived(Math.max(value.length, ...items.map((i) => (i.detail ?? "").length)));
</script>

<table class={{ bare, wide: Boolean(extra) }} style:--rank="{rankWidth(items.length)}px" style:--value="{valueChars}ch">
  <thead>
    <tr>
      <th class="n">#</th>
      <th>{title}</th>
      {#if extra}<th class="extra">{extra}</th>{/if}
      <th class="value">{value}</th>
    </tr>
  </thead>
  <tbody>
    {#each items as item, i (item.title + (item.subtitle ?? "") + i)}
      <tr>
        <td class="n num">{i + 1}</td>
        <td>
          <span class="main">
            {#if !bare}<span class="art"><Cover small {round} lookup={item.lookup} mbid={item.mbid} youtube={item.youtube} /></span>{/if}
            <span class="text">
              {#if item.href}<a class="title" href={item.href}>{item.title}</a>{:else}<span class="title">{item.title}</span>{/if}
              {#if item.subtitle}
                {#if item.subtitleHref}<a class="sub" href={item.subtitleHref}>{item.subtitle}</a>
                {:else}<span class="sub">{item.subtitle}</span>{/if}
              {/if}
            </span>
          </span>
        </td>
        {#if extra}
          <td class="extra">
            {#if item.extraHref}<a class="sub" href={item.extraHref}>{item.extra}</a>{:else}<span class="sub">{item.extra ?? ""}</span>{/if}
          </td>
        {/if}
        <td class="value num">{item.detail ?? ""}</td>
      </tr>
    {/each}
  </tbody>
</table>

<style>
  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: var(--text-m);
  }
  th {
    height: 32px;
    padding: 0 10px;
    border-bottom: 1px solid var(--line-row);
    color: var(--faint);
    font-size: var(--text-s);
    font-weight: 500;
    text-align: left;
  }
  td {
    height: 60px;
    padding: 0 10px;
    border-bottom: 1px solid var(--line-row);
    vertical-align: middle;
  }
  tbody tr:last-child td {
    border-bottom: 0;
  }
  tbody tr:hover td {
    background: var(--row-hover);
  }
  tbody tr:hover td:first-child {
    border-radius: var(--radius-m) 0 0 var(--radius-m);
  }
  tbody tr:hover td:last-child {
    border-radius: 0 var(--radius-m) var(--radius-m) 0;
  }
  .n {
    /* The number, and the cell's padding. */
    width: calc(var(--rank) + 20px);
    color: var(--faint);
    text-align: right;
  }
  .value {
    /* The figure, and the cell's padding. */
    width: calc(var(--value) + 20px);
    color: var(--muted);
    text-align: right;
    white-space: nowrap;
  }
  .extra {
    display: none;
  }
  @media (min-width: 900px) {
    .extra {
      display: table-cell;
      width: 32%;
    }
    .extra .sub {
      color: var(--ink-soft);
      font-size: var(--text-m);
    }
  }
  .main {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }
  .art {
    width: 40px;
    flex: none;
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
    font-size: var(--text-l);
    font-weight: 600;
  }
  .sub {
    display: block;
    color: var(--muted);
    font-size: var(--text-s);
  }
  a.title:hover,
  a.sub:hover {
    text-decoration: underline;
  }
</style>
