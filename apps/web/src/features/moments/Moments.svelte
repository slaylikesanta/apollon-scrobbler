<!--
  An artist's frozen moments, read-only: the one chosen (the newest unless the address names another) laid out like
  the artist's page (photo, name, sentence, first and last listens, top tracks), every figure as it was copied.
  The other moments are a row of dates.
-->
<script lang="ts">
  import type { ArtistMoments } from "../../api/index.ts";
  import { formatParisDateTime, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
    import { DetailHead, Empty, Section, Statement, Tabs, TrackRows } from "../../ui/kit/index.ts";
  // Not ../explorer/index.ts: the explorer shows this feature's button.
  import { artistStatement } from "../explorer/model.ts";
  import { FirstLast } from "../listens/index.ts";
  import { explorerPath, pageArtist } from "../paths/index.ts";
  import { chosenMoment, momentTabs } from "./model.ts";

  let { data, chosen }: { data: ArtistMoments; chosen?: number } = $props();

  const moment = $derived(chosenMoment(data.moments, chosen));
  const artistHref = $derived(explorerPath({ periode: "all_time", artiste: data.artist }));
</script>

<div class="page">
  {#if moment}
    <div class="head">
      {#if data.moments.length > 1}
        <Tabs label={m.moments_title()} tabs={momentTabs(data.moments, moment, data.artist)} />
      {/if}
      <DetailHead
        kind={m.moment_kind()}
        title={data.artist}
        href={artistHref}
        photo={moment.photo}
        lookup={{ kind: "artist", artist: data.artist }}
      />
      <Statement text={artistStatement(moment, "all_time")} />
      <p class="mtrl-body-medium quiet num">{m.moment_captured({ date: formatParisDateTime(moment.capturedAt) })}</p>
      <FirstLast artist={data.artist} listens={moment} />
    </div>
    {#if moment.topTracks.length > 0}
      <div>
        <Section title={m.top_tracks()}>
          <TrackRows
            ranked
            items={moment.topTracks.map((t) => ({
              title: t.track,
              extra: t.album ?? "",
              detail: formatPlays(t.listenCount),
              lookup: { kind: "album", artist: pageArtist(t.artist), album: t.album, track: t.track },
            }))}
          />
        </Section>
      </div>
    {/if}
  {:else}
    <div class="head">
      <span class="mtrl-label-large quiet">{m.moments_title()}</span>
      <Empty>
        {m.moments_none({ artist: data.artist })}
        <a class="link" href={artistHref}>{data.artist}</a>
      </Empty>
    </div>
  {/if}
</div>

<style>
  .head {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--mtrl-space-300);
  }
  .link {
    display: block;
    margin-top: var(--mtrl-space-100);
  }
</style>
