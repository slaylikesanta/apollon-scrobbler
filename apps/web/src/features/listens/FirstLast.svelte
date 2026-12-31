<!-- The first and last listens of an artist as figures: the title, then the date and time in Paris. -->
<script lang="ts">
  import { formatParisDateTime } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Figures } from "../../ui/kit/index.ts";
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

  const figure = (label: string, track: string | null, at: number | null) =>
    track !== null && at !== null
      ? [{ label, value: track, note: formatParisDateTime(at), href: explorerPath({ periode: "all_time", artiste: artist, titre: track }) }]
      : [];
  const figures = $derived([
    ...figure(m.stat_first(), listens.firstTrack, listens.firstListenedAt),
    ...figure(m.stat_last(), listens.lastTrack, listens.lastListenedAt),
  ]);
</script>

{#if figures.length > 0}<Figures {figures} />{/if}
