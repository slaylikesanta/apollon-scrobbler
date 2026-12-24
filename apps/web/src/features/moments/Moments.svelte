<!--
  An artist's frozen moments, read-only: the one chosen (the newest unless the address names another) laid out like
  the artist's page (photo, name, sentence, first and last listens, top tracks), every figure as it was copied.
  The other moments are a row of dates.
-->
<script lang="ts">
  import type { ArtistMoments } from "../../api/index.ts";
  import { formatCount, formatParisDateTime } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Empty, Section, Statement, Tabs, TrackTable } from "../../ui/kit/index.ts";
  // Not ../explorer/index.ts: the explorer shows this feature's button.
  import { artistStatement } from "../explorer/model.ts";
  import { FirstLast } from "../listens/index.ts";
  import { explorerPath, pageArtist } from "../paths/index.ts";
  import { chosenMoment, momentTabs } from "./model.ts";

  let { data, chosen }: { data: ArtistMoments; chosen?: number } = $props();

  const moment = $derived(chosenMoment(data.moments, chosen));
  const artistHref = $derived(explorerPath({ periode: "all_time", artiste: data.artist }));

  /** The kept picture no longer loads: the artist's current one stands in. */
  let broken = $state<string | null>(null);
  let img: HTMLImageElement | undefined = $state();
  // An image that failed before hydration fired its event before anyone listened.
  $effect(() => {
    if (img?.complete && img.naturalWidth === 0) broken = img.getAttribute("src");
  });
</script>

<div class="page">
  {#if moment}
    <div class="pad head">
      <div class="topline"><span class="kind">{m.moment_kind()}</span></div>
      {#if data.moments.length > 1}
        <Tabs label={m.moments_title()} tabs={momentTabs(data.moments, moment, data.artist)} />
      {/if}
      <header class="artist">
        <span class="photo">
          {#if moment.photo && broken !== moment.photo}
            <img bind:this={img} src={moment.photo} alt="" onerror={() => (broken = moment.photo)} />
          {:else}
            <Cover round lookup={{ kind: "artist", artist: data.artist }} />
          {/if}
        </span>
        <h1><a href={artistHref}>{data.artist}</a></h1>
      </header>
      <Statement text={artistStatement(moment, "all_time")} />
      <p class="num captured">{m.moment_captured({ date: formatParisDateTime(moment.capturedAt) })}</p>
      <FirstLast artist={data.artist} listens={moment} />
    </div>
    {#if moment.topTracks.length > 0}
      <div class="pad stack">
        <Section title={m.top_tracks()}>
          <TrackTable
            title={m.col_title()}
            extra={m.col_album()}
            value={m.col_listens()}
            items={moment.topTracks.map((t) => ({
              title: t.track,
              extra: t.album ?? "",
              detail: formatCount(t.listenCount),
              lookup: { kind: "album", artist: pageArtist(t.artist), album: t.album, track: t.track },
            }))}
          />
        </Section>
      </div>
    {/if}
  {:else}
    <div class="pad head">
      <div class="topline"><span class="kind">{m.moments_title()}</span></div>
      <Empty>
        {m.moments_none({ artist: data.artist })}
        <a class="link" href={artistHref}>{data.artist}</a>
      </Empty>
    </div>
  {/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-section);
  }
  .pad {
    padding: var(--page-top) var(--page-x) 0;
  }
  .stack {
    padding-top: 0;
  }
  .head {
    display: grid;
    gap: var(--space-6);
  }
  .kind {
    color: var(--faint);
    font-size: var(--text-s);
  }
  .artist {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-5) var(--space-6);
  }
  .photo {
    width: clamp(96px, 16vw, 184px);
    flex: none;
  }
  .photo img {
    display: block;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 50%;
    object-fit: cover;
    background: var(--raised);
  }
  h1 {
    flex: 1 1 280px;
    min-width: 0;
    font-size: var(--text-display);
    font-weight: 700;
    line-height: 0.95;
    letter-spacing: -0.045em;
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  h1 a:hover {
    text-decoration: underline;
  }
  .captured {
    color: var(--muted);
    font-size: var(--text-m);
  }
  .link {
    display: block;
    margin-top: var(--space-2);
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline;
  }
</style>
