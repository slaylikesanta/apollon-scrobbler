<!-- How much of an album was heard: a sentence, then the tracks never played, in the album's order. -->
<script lang="ts">
  import { formatTrackLength } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Section, Statement, TrackRows } from "../../ui/kit/index.ts";
  import { type AlbumInfo, albumProgress } from "./album.ts";

  let { info }: { info: AlbumInfo } = $props();
  const sentence = $derived(albumProgress(info));
</script>

{#if sentence}
  <Section title={m.album_progress()}>
    <div class="progress">
      <Statement text={sentence} />
      {#if info.unheard.length > 0}
        <h3 class="mtrl-title-small quiet">{m.album_unheard()}</h3>
        <TrackRows
          bare
          items={info.unheard.map((track) => ({
            title: track.title,
            detail: track.duration > 0 ? formatTrackLength(track.duration) : undefined,
          }))}
        />
      {/if}
    </div>
  </Section>
{/if}

<style>
  .progress {
    display: grid;
    gap: var(--mtrl-space-200);
  }
</style>
