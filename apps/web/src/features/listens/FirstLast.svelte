<!-- The first and last listens of an artist: the title, then the date and time in Paris. -->
<script lang="ts">
  import { formatParisDateTime } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { explorerPath } from "../paths/index.ts";

  interface Props {
    artist: string;
    listens: {
      firstListenedAt: number | null;
      firstTrack: string | null;
      lastListenedAt: number | null;
      lastTrack: string | null;
    };
  }
  let { artist, listens }: Props = $props();

  const rows = $derived([
    { label: m.stat_first(), track: listens.firstTrack, at: listens.firstListenedAt },
    { label: m.stat_last(), track: listens.lastTrack, at: listens.lastListenedAt },
  ]);
</script>

<dl>
  {#each rows as row (row.label)}
    {#if row.track !== null && row.at !== null}
      <div>
        <dt class="mtrl-label-large quiet">{row.label}</dt>
        <dd class="mtrl-title-medium"><a href={explorerPath({ periode: "all_time", artiste: artist, titre: row.track })}>{row.track}</a></dd>
        <dd class="mtrl-body-medium quiet num"><time datetime={new Date(row.at * 1000).toISOString()}>{formatParisDateTime(row.at)}</time></dd>
      </div>
    {/if}
  {/each}
</dl>

<style>
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
    gap: var(--mtrl-space-200) var(--mtrl-space-400);
  }
  div {
    min-width: 0;
    overflow-wrap: anywhere;
  }
</style>
