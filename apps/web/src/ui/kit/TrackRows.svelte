<!--
  Items as Material's segmented list: rank, picture, title over its supporting line (the artist, then the album or a
  note), the figure at the end, then a control when the caller gives one. The row leads to its item.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { Cover } from "../cover/index.ts";
  import { type Item, rankWidth } from "./items.ts";

  interface Props {
    items: Item[];
    ranked?: boolean;
    /** Round pictures (artists). */
    round?: boolean;
    /** No pictures (an album's own tracks). */
    bare?: boolean;
    /** Something at the end of each row (a button), by index. */
    trailing?: Snippet<[number]>;
  }
  let { items, ranked = false, round = false, bare = false, trailing }: Props = $props();
  const id = $props.id();
</script>

<div class="mtrl-list mtrl-list--segmented mtrl-list--tone-surface-container" style:--rank="{rankWidth(items.length)}px">
  <ol class="mtrl-list__content">
    {#each items as item, i (item.title + (item.subtitle ?? "") + i)}
      <li class={["mtrl-list__item", item.subtitle || item.extra ? "mtrl-list__item--two-line" : "mtrl-list__item--one-line"]}>
        {#if item.href}<a class="mtrl-list__action" href={item.href} aria-labelledby="{id}-{i}"></a>{/if}
        {#if ranked}<span class="mtrl-list__leading mtrl-list__leading--text rank num">{i + 1}</span>{/if}
        {#if !bare}
          <span class="mtrl-list__leading {round ? 'mtrl-list__leading--avatar' : 'mtrl-list__leading--image'}">
            <Cover small {round} radius="0" lookup={item.lookup} mbid={item.mbid} youtube={item.youtube} />
          </span>
        {/if}
        <span class="mtrl-list__text">
          <span class="mtrl-list__headline" id="{id}-{i}">{item.title}</span>
          {#if item.subtitle || item.extra}
            <span class="mtrl-list__supporting">
              {#if item.subtitleHref}<a href={item.subtitleHref}>{item.subtitle}</a>{:else}{item.subtitle ?? ""}{/if}{#if item.subtitle && item.extra}{" · "}{/if}{#if item.extraHref}<a href={item.extraHref}>{item.extra}</a>{:else}{item.extra ?? ""}{/if}
            </span>
          {/if}
        </span>
        {#if item.detail}<span class="mtrl-list__trailing mtrl-list__trailing--text num">{item.detail}</span>{/if}
        {#if trailing}<span class="mtrl-list__trailing" data-list-control>{@render trailing(i)}</span>{/if}
      </li>
    {/each}
  </ol>
</div>

<style>
  .mtrl-list__headline {
    display: block;
  }
  .rank {
    justify-content: end;
    width: var(--rank);
  }
</style>
