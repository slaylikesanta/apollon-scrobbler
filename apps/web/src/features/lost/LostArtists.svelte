<!--
  "Perdus de vue": one artist not played for years, with the first and last tracks heard from them, and what to do:
  keep them (never asked again) or stop showing them anywhere. The answer brings the next one; the count opens the whole list.
  Visitors see the artist without the buttons.
-->
<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import type { LostArtists } from "../../api/index.ts";
  import { formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Section } from "../../ui/kit/index.ts";
  import { FirstLast } from "../listens/index.ts";
  import { explorerPath, lostPath } from "../paths/index.ts";
  import { hideArtist, keepArtist } from "./actions.ts";

  interface Props {
    lost: Pick<LostArtists, "years" | "remaining" | "next">;
    canEdit: boolean;
  }
  let { lost, canEdit }: Props = $props();

  let busy = $state(false);
  async function answer(action: (artist: string) => Promise<void>, artist: string) {
    if (busy) return;
    busy = true;
    try {
      await action(artist);
    } finally {
      busy = false;
    }
  }
</script>

{#if lost.next}
  {@const a = lost.next}
  {@const href = explorerPath({ periode: "all_time", artiste: a.artist })}
  <Section title={m.lost_title()} href={lostPath()} more={m.lost_all({ count: lost.remaining })}>
    <div class="card">
      <div class="who">
        <a class="photo" {href} tabindex="-1" aria-hidden="true"><Cover round lookup={{ kind: "artist", artist: a.artist }} /></a>
        <div class="text">
          <h3><a {href}>{a.artist}</a></h3>
          <p class="num">{formatPlays(a.listenCount)} · {m.lost_since({ years: lost.years })}</p>
        </div>
      </div>
      <FirstLast artist={a.artist} listens={a} />
      {#if canEdit}
        <div class="actions">
          <Button type="button" disabled={busy} onclick={() => answer(keepArtist, a.artist)}>{m.lost_keep()}</Button>
          <Button type="button" data-variant="quiet" disabled={busy} onclick={() => answer(hideArtist, a.artist)}>{m.lost_hide()}</Button>
        </div>
      {/if}
    </div>
  </Section>
{/if}

<style>
  .card {
    display: grid;
    gap: var(--space-4);
    padding: var(--space-5);
    border-radius: var(--radius-l);
    background: var(--chip);
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    min-width: 0;
  }
  .photo {
    width: 72px;
    flex: none;
  }
  .text {
    display: grid;
    gap: 4px;
    min-width: 0;
  }
  h3 {
    font-size: var(--text-section);
    font-weight: 700;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  h3 a:hover {
    text-decoration: underline;
  }
  p {
    color: var(--muted);
    font-size: var(--text-m);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
  }
  /* The grey button on the card, which has the same grey. */
  .actions :global([data-slot="button"][data-variant="quiet"]) {
    background: var(--chip-hover);
  }
  .actions :global([data-slot="button"][data-variant="quiet"]:hover) {
    background: var(--chip-active);
  }
</style>
