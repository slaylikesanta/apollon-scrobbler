<!--
  The home: the period in one sentence (with what plays now, or played last, in a card under it), three
  figures, top artists and top albums as rows of cards, top tracks, the last
  listens, an artist lost sight of (for the owner), and the way to the year in review.
-->
<script lang="ts">
  import { IconButton } from "material/svelte";
  import { formatAgo } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import {
    CardRow,
    Empty,
    Figures,
    iconMarkup,
    LinkButton,
    PageHead,
    PeriodSelect,
    Section,
    TrackRows,
  } from "../../ui/kit/index.ts";
  import { topItems } from "../explorer/items.ts";
  import { periodOptions } from "../explorer/model.ts";
  import { isLoved, lovedSet } from "../favourites/index.ts";
  import { ListenList, love, unlove } from "../listens/index.ts";
  import { LostArtists } from "../lost/index.ts";
  import { explorerPath, historyPath, homePath, retrospectivePath } from "../paths/index.ts";
  import type { HomeData } from "./load.ts";
  import { homeFigures, homeStatement } from "./model.ts";

  let { data, owner }: { data: HomeData; owner: boolean } = $props();

  const periode = $derived(data.period);
  const year = new Date().getUTCFullYear();

  const artists = $derived(topItems("artists", data.artists, periode).slice(0, 10));
  const albums = $derived(topItems("albums", data.albums, periode));
  const tracks = $derived(topItems("tracks", data.tracks, periode));
  const loved = $derived(lovedSet(data.loved));
  const empty = $derived(data.summary.listenCount === 0);
  // What plays now, else the last listen: the first thing the page says.
  const latest = $derived(
    data.nowPlaying
      ? { track: data.nowPlaying, live: true, at: null }
      : data.listens[0]
        ? { track: data.listens[0], live: false, at: data.listens[0].listenedAt }
        : null,
  );
  const t = $derived(latest?.track);
  const sleeve = $derived(t && { kind: "album" as const, artist: t.artist, album: t.album, track: t.track });
  const isFav = $derived(t ? isLoved(loved, t) : false);
  const trackHref = $derived(t && explorerPath({ periode: "all_time", artiste: t.artist, titre: t.track }));
</script>

{#snippet picker()}
  <PeriodSelect
    label={m.period_label()}
    value={periode}
    options={periodOptions()}
    href={(v) => homePath(v as typeof periode)}
  />
{/snippet}

<div class="page">
  <header class="lead">
    <PageHead statement={empty ? m.period_empty() : homeStatement(data, periode)} aside={picker} />
    {#if latest && t && sleeve}
      <div class="mtrl-card mtrl-card--filled mtrl-card--interactive mtrl-card--link now">
        <a class="mtrl-card__link" href={trackHref} aria-labelledby="now-track"></a>
        <span class="sleeve"><Cover radius="0" mbid={t.mbids?.release} lookup={sleeve} fallback={{ kind: "artist", artist: t.artist }} /></span>
        <div class="now-text">
          <span class="mtrl-label-large quiet">
            {latest.live ? m.now_playing() : m.home_last_played({ when: formatAgo(latest.at ?? 0) })}
          </span>
          <span class="mtrl-title-large mtrl-truncate" id="now-track">{t.track}</span>
          <span class="mtrl-body-medium quiet mtrl-truncate">
            <a href={explorerPath({ periode: "all_time", artiste: t.artist })}>{t.artist}</a>{#if t.album}{" · "}<a href={explorerPath({ periode: "all_time", artiste: t.artist, album: t.album })}>{t.album}</a>{/if}
          </span>
        </div>
        {#if owner}
          <IconButton
            toggle
            selected={isFav}
            icon={iconMarkup("heart")}
            selectedIcon={iconMarkup("heart", true)}
            ariaLabel={isFav ? m.unlove() : m.love()}
            onchange={() => (isFav ? unlove(t) : love(t))}
          />
        {/if}
      </div>
    {/if}
    {#if !empty}<Figures figures={homeFigures(data)} />{/if}
  </header>

  {#if artists.length > 0}
    <Section title={m.top_artists()} href={explorerPath({ periode })} arrows>
      <CardRow items={artists} ranked />
    </Section>
  {/if}

  {#if albums.length > 0}
    <Section title={m.top_albums()} href={explorerPath({ periode, vue: "albums" })} arrows>
      <CardRow items={albums} ranked />
    </Section>
  {/if}

  {#if tracks.length > 0}
    <Section title={m.top_tracks()} href={explorerPath({ periode, vue: "tracks" })}>
      <TrackRows items={tracks} ranked />
    </Section>
  {/if}

  <Section title={m.home_recent()} href={historyPath()}>
    {#if data.listens.length > 0}
      <ListenList listens={data.listens.slice(0, 8)} {loved} {owner} />
    {:else}
      <Empty>{m.home_empty()}</Empty>
    {/if}
  </Section>

  {#if data.lost}<LostArtists lost={data.lost} />{/if}

  <div class="mtrl-card mtrl-card--filled retro">
    <h2 class="mtrl-headline-small">{m.home_retro({ year })}</h2>
    <p class="mtrl-body-large quiet">{m.home_retro_lead()}</p>
    <LinkButton variant="tonal" href={retrospectivePath()}>{m.home_retro_open({ year })}</LinkButton>
  </div>
</div>

<style>
  .lead {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--mtrl-space-200);
  }
  .now {
    flex-direction: row;
    align-items: center;
    padding-right: var(--mtrl-space-100);
  }
  .sleeve {
    width: 112px;
    flex: none;
  }
  .now-text {
    display: grid;
    flex: 1;
    gap: var(--mtrl-space-25);
    min-width: 0;
    padding: var(--mtrl-space-200);
  }
  .retro {
    align-items: start;
    gap: var(--mtrl-space-100);
    padding: var(--mtrl-space-300);
  }
  .retro :global(.mtrl-button) {
    margin-top: var(--mtrl-space-100);
  }
</style>
