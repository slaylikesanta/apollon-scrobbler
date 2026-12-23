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
        <dt>{row.label}</dt>
        <dd class="track"><a href={explorerPath({ periode: "all_time", artiste: artist, titre: row.track })}>{row.track}</a></dd>
        <dd class="num when"><time datetime={new Date(row.at * 1000).toISOString()}>{formatParisDateTime(row.at)}</time></dd>
      </div>
    {/if}
  {/each}
</dl>

<style>
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
    gap: var(--space-4) var(--space-6);
    margin: 0;
  }
  div {
    display: grid;
    align-content: start;
    gap: 4px;
    min-width: 0;
  }
  dt {
    color: var(--muted);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  dd {
    margin: 0;
  }
  .track {
    font-size: var(--text-l);
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  .track a:hover {
    text-decoration: underline;
  }
  .when {
    color: var(--muted);
    font-size: var(--text-m);
  }
</style>
