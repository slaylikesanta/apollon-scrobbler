<!-- How much of an album was heard: a sentence, then the tracks never played, in the album's order. -->
<script lang="ts">
  import { formatTrackLength } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Section, Statement } from "../../ui/kit/index.ts";
  import { type AlbumInfo, albumProgress } from "./album.ts";

  let { info }: { info: AlbumInfo } = $props();
  const sentence = $derived(albumProgress(info));
</script>

{#if sentence}
  <Section title={m.album_progress()}>
    <div class="progress">
      <Statement text={sentence} />
      {#if info.unheard.length > 0}
        <div>
          <h3>{m.album_unheard()}</h3>
          <ul>
            {#each info.unheard as track, i (i)}
              <li>
                <span>{track.title}</span>
                {#if track.duration > 0}<span class="num length">{formatTrackLength(track.duration)}</span>{/if}
              </li>
            {/each}
          </ul>
        </div>
      {/if}
    </div>
  </Section>
{/if}

<style>
  .progress {
    display: grid;
    gap: var(--space-6);
  }
  h3 {
    margin: 0 0 var(--space-3);
    color: var(--muted);
    font-size: var(--text-s);
    font-weight: 400;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-3) 0;
    border-top: 1px solid var(--line);
    overflow-wrap: anywhere;
  }
  .length {
    flex: none;
    color: var(--muted);
  }
</style>
