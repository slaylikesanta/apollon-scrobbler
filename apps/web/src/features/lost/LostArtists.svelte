<!--
  "Perdus de vue": one artist not played for years, with the first and last tracks heard from them, and what to do:
  keep them (never asked again) or stop showing them anywhere. The answer brings the next one; the count opens the whole list.
  Only the owner gets it.
-->
<script lang="ts">
  import { Button } from "material/svelte";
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
  }
  let { lost }: Props = $props();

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
    <div class="mtrl-card mtrl-card--outlined">
      <div class="who">
        <a class="photo" {href} tabindex="-1" aria-hidden="true"><Cover round lookup={{ kind: "artist", artist: a.artist }} /></a>
        <div class="text">
          <h3 class="mtrl-title-large"><a {href}>{a.artist}</a></h3>
          <p class="mtrl-body-medium quiet num">{formatPlays(a.listenCount)} · {m.lost_since({ years: lost.years })}</p>
        </div>
      </div>
      <FirstLast artist={a.artist} listens={a} />
      <div class="actions">
        <Button variant="tonal" disabled={busy} onclick={() => answer(hideArtist, a.artist)}>{m.lost_hide()}</Button>
        <Button disabled={busy} onclick={() => answer(keepArtist, a.artist)}>{m.lost_keep()}</Button>
      </div>
    </div>
  </Section>
{/if}

<style>
  .mtrl-card {
    gap: var(--mtrl-space-200);
    padding: var(--mtrl-space-200);
  }
  .who {
    display: flex;
    align-items: center;
    gap: var(--mtrl-space-200);
    min-width: 0;
  }
  .photo {
    width: 72px;
    flex: none;
  }
  .text {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: end;
    gap: var(--mtrl-space-100);
  }
</style>
