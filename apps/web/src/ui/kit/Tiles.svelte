<!--
  Facts as equal tiles in a grid, each built the same way: an optional picture (round for an artist,
  square for a sleeve), a small uppercase label, the value, a grey detail line. A tile with a link is one.
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Tile } from "./items.ts";

  let { tiles }: { tiles: Tile[] } = $props();
</script>

<ul>
  {#each tiles as tile (tile.label)}
    <li>
      <svelte:element this={tile.href ? "a" : "div"} href={tile.href} class="tile">
        {#if tile.lookup}
          <span class="art"><Cover small round={tile.lookup.kind === "artist"} lookup={tile.lookup} /></span>
        {/if}
        <span class="text">
          <span class="label">{tile.label}</span>
          <strong class="num">{tile.value}</strong>
          {#if tile.detail}<span class="detail num">{tile.detail}</span>{/if}
        </span>
      </svelte:element>
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
    gap: var(--space-3);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .tile {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    height: 100%;
    min-height: 88px;
    padding: var(--space-4);
    border-radius: var(--radius-l);
    background: var(--chip);
    transition: background-color 120ms;
  }
  a.tile:hover {
    background: #262626;
  }
  .art {
    width: 56px;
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
    font-size: var(--text-figure);
    font-weight: 600;
    letter-spacing: -0.01em;
    line-height: 1.25;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .detail {
    overflow: hidden;
    color: var(--faint);
    font-size: var(--text-s);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
</style>
