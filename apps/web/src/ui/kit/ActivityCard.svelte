<!--
  One fact told plainly: a tiny overline, up to two round artist photos, one bold sentence,
  and a thin accent bar for a share (0 to 1).
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { Cover } from "../cover/index.ts";
  import type { Lookup } from "../cover/artwork.ts";

  interface Props {
    overline: string;
    photos?: Lookup[];
    /** Between 0 and 1; no bar without it. */
    share?: number;
    /** A line under the bar ("27 % de tes écoutes"). */
    note?: string;
    href?: string;
    children: Snippet;
  }
  let { overline, photos = [], share, note, href, children }: Props = $props();
</script>

<svelte:element this={href ? "a" : "div"} {href} class="card">
  <span class="overline">{overline}</span>
  {#if photos.length > 0}
    <span class="photos">
      {#each photos.slice(0, 2) as lookup, i (i)}
        <span class="photo"><Cover round lookup={lookup} /></span>
      {/each}
    </span>
  {/if}
  <p class={{ low: photos.length === 0 }}>{@render children()}</p>
  {#if share !== undefined}
    <span class="bar" aria-hidden="true"><span style:width="{Math.round(Math.min(1, Math.max(0, share)) * 100)}%"></span></span>
  {/if}
  {#if note}<span class="note num">{note}</span>{/if}
</svelte:element>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: 18px;
    border-radius: var(--radius-m);
    background: #141414;
  }
  a.card:hover {
    background: #1a1a1a;
  }
  .photos {
    display: flex;
  }
  .overline,
  .photos,
  .note {
    align-self: flex-start;
  }
  .photo {
    width: 48px;
  }
  .photo + .photo {
    margin-left: -12px;
    border: 3px solid #141414;
    border-radius: 50%;
  }
  p.low {
    margin-top: auto;
  }
  p {
    font-size: 17px;
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }
  p :global(em) {
    font-style: normal;
    color: var(--accent);
  }
  .bar {
    height: 3px;
    border-radius: 2px;
    background: var(--hover);
    overflow: hidden;
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--accent);
  }
  .note {
    color: var(--muted);
    font-size: 12px;
  }
</style>
