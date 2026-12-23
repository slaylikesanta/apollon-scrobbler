<!-- Every artist lost sight of, most played first, each with the two answers for the owner (the row leaves
  once answered) and nothing to press for visitors. -->
<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { SvelteSet } from "svelte/reactivity";
  import type { LostArtists } from "../../api/index.ts";
  import { formatDate, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Empty } from "../../ui/kit/index.ts";
  import { explorerPath } from "../paths/index.ts";
  import { hideArtist, keepArtist } from "./actions.ts";

  let { lost, canEdit }: { lost: LostArtists; canEdit: boolean } = $props();

  /** Artists whose answer is on its way: the other rows stay usable. */
  const busy = new SvelteSet<string>();
  async function answer(action: (artist: string) => Promise<void>, artist: string) {
    if (busy.has(artist)) return;
    busy.add(artist);
    try {
      await action(artist);
    } finally {
      busy.delete(artist);
    }
  }
</script>

<div class="page">
  <header>
    <h1>{m.lost_title()}{#if lost.remaining > 0}<span class="num">{` · ${lost.remaining}`}</span>{/if}</h1>
    <p>
      {m.lost_lead({ years: lost.years, min: lost.minListens })}
      {#if canEdit}{m.lost_lead_owner()}{/if}
    </p>
  </header>

  {#if lost.artists.length > 0}
    <ul>
      {#each lost.artists as a (a.artist)}
        {@const href = explorerPath({ periode: "all_time", artiste: a.artist })}
        <li>
          <a class="photo" {href} tabindex="-1" aria-hidden="true"><Cover round lookup={{ kind: "artist", artist: a.artist }} /></a>
          <div class="text">
            <a class="name" {href}>{a.artist}</a>
            <p class="num">
              {formatPlays(a.listenCount)} · {m.lost_last({ track: a.lastTrack, date: formatDate(a.lastListenedAt) })}
            </p>
          </div>
          {#if canEdit}
            <div class="actions">
              <Button
                type="button"
                aria-label={`${m.lost_keep()} : ${a.artist}`}
                disabled={busy.has(a.artist)}
                onclick={() => answer(keepArtist, a.artist)}>{m.lost_keep()}</Button
              >
              <Button
                type="button"
                data-variant="quiet"
                aria-label={`${m.lost_hide()} : ${a.artist}`}
                disabled={busy.has(a.artist)}
                onclick={() => answer(hideArtist, a.artist)}>{m.lost_hide()}</Button
              >
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {:else}
    <Empty>{m.lost_none()}</Empty>
  {/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-6);
    padding: var(--space-4) var(--page-x) 0;
  }
  header {
    display: grid;
    gap: var(--space-1);
  }
  h1 {
    font-size: var(--text-page);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }
  h1 span,
  p {
    color: var(--muted);
  }
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 56px minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3) var(--space-4);
    padding: var(--space-3) 0;
  }
  .text {
    display: grid;
    gap: 4px;
    min-width: 0;
  }
  .name {
    font-size: var(--text-l);
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .name:hover {
    text-decoration: underline;
  }
  .text p {
    font-size: var(--text-m);
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    gap: var(--space-2);
  }
  /* On a phone the buttons go under the name. */
  @media (max-width: 767px) {
    .actions {
      grid-column: 2 / -1;
    }
  }
</style>
