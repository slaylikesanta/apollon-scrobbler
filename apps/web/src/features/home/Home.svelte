<!--
  The home: the period in one sentence (with what plays now, or played last, on the line above it), three
  figures, top artists as tall ranked photos, top albums as a row of sleeves, top tracks, the last
  listens, an artist lost sight of (for the owner), and the way to the year in review.
-->
<script lang="ts">
  import { formatAgo } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
    import {
    Carousel,
    Empty,
    Figures,
    Icon,
    PeriodSelect,
    Portraits,
    Section,
    Statement,
    TrackTable,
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

  const artists = $derived(topItems("artists", data.artists, periode).slice(0, 5));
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

<div class="page">
  <header class="lead">
    <div class="topline">
      <span class="kind">{m.nav_home()}</span>
      <PeriodSelect
        label={m.period_label()}
        value={periode}
        options={periodOptions()}
        href={(v) => homePath(v as typeof periode)}
      />
    </div>
    <div class="opening">
      <Statement tag="h1" text={empty ? m.period_empty() : homeStatement(data, periode)} />
    </div>
    {#if latest && t && sleeve}
      <div class={["now", { live: latest.live }]}>
        <a class="sleeve" href={trackHref} tabindex="-1" aria-hidden="true">
          <Cover mbid={t.mbids?.release} lookup={sleeve} fallback={{ kind: "artist", artist: t.artist }} radius="var(--radius-l)" />
        </a>
        <div class="now-text">
          <span class="when">
            {#if latest.live}<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>{m.now_playing()}
            {:else}{m.home_last_played({ when: formatAgo(latest.at ?? 0) })}{/if}
          </span>
          <a class="track" href={trackHref}>{t.track}</a>
          <span class="by">
            <a href={explorerPath({ periode: "all_time", artiste: t.artist })}>{t.artist}</a>{#if t.album}<span class="sep">·</span><a href={explorerPath({ periode: "all_time", artiste: t.artist, album: t.album })}>{t.album}</a>{/if}
          </span>
        </div>
        {#if owner}
          <button
            type="button"
            class="love"
            aria-label={isFav ? m.unlove() : m.love()}
            aria-pressed={isFav}
            onclick={() => (isFav ? unlove(t) : love(t))}
          >
            <Icon name="heart" size={20} filled={isFav} />
          </button>
        {/if}
      </div>
    {/if}
    {#if !empty}<Figures figures={homeFigures(data)} />{/if}
  </header>

  {#if artists.length > 0}
    <Section title={m.top_artists()} href={explorerPath({ periode })} arrows>
      <Portraits items={artists} />
    </Section>
  {/if}

  {#if albums.length > 0}
    <Section title={m.top_albums()} href={explorerPath({ periode, vue: "albums" })} arrows>
      <Carousel items={albums} ranked />
    </Section>
  {/if}

  {#if tracks.length > 0}
    <Section title={m.top_tracks()} href={explorerPath({ periode, vue: "tracks" })}>
      <TrackTable items={tracks} title={m.col_title()} extra={m.col_album()} value={m.col_listens()} />
    </Section>
  {/if}

  <Section title={m.home_recent()} href={historyPath()}>
    {#if data.listens.length > 0}
      <ListenList listens={data.listens.slice(0, 8)} {loved} {owner} albums />
    {:else}
      <Empty>{m.home_empty()}</Empty>
    {/if}
  </Section>

  {#if data.lost}<LostArtists lost={data.lost} />{/if}

  <a class="retro" href={retrospectivePath()}>
    <span class="retro-over">{m.nav_retro()}</span>
    <strong>{m.home_retro({ year })}</strong>
    <span class="retro-lead">{m.home_retro_lead()}</span>
    <span class="retro-go">{m.home_retro_open({ year })}<Icon name="chevron" size={16} /></span>
  </a>
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-section);
    padding: var(--page-top) var(--page-x) 0;
  }
  /*
   * The opening: the period and its sentence, beside them what plays now (or played last) with its sleeve
   * large, then the figures across. On a phone the listen comes first, as a row.
   */
  .lead {
    display: grid;
    gap: var(--space-6);
    min-width: 0;
  }
  .lead :global(.figures) {
    padding-top: var(--space-5);
    border-top: 1px solid var(--line);
  }
  /* The page's name and, at the right as on every page, the period. */
  .topline {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    order: -2;
  }
  .kind {
    color: var(--faint);
    font-size: var(--text-s);
  }
  .opening {
    display: grid;
    justify-items: start;
    align-content: start;
    gap: var(--space-5);
    min-width: 0;
  }
  .now {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-4);
    order: -1;
    min-width: 0;
  }
  .sleeve:hover {
    opacity: 0.85;
  }
  .now-text {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .when {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    margin-bottom: 2px;
    color: var(--muted);
    font-size: var(--text-s);
  }
  .live .when {
    color: var(--accent);
    font-weight: 600;
  }
  .track,
  .by {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .track {
    font-size: var(--text-figure);
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
  }
  .by {
    color: var(--muted);
    font-size: var(--text-l);
  }
  .track:hover,
  .by a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .sep {
    margin: 0 6px;
  }
  .love {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: var(--raised);
    color: var(--muted);
    transition:
      background-color 120ms,
      color 120ms;
  }
  .love:hover {
    background: var(--overlay);
    color: var(--ink);
  }
  .love[aria-pressed="true"] {
    color: var(--accent);
  }
  @media (min-width: 900px) {
    .lead {
      grid-template-columns: minmax(0, 1fr) 248px;
      column-gap: var(--space-7);
    }
    .lead :global(.figures),
    .topline {
      grid-column: 1 / -1;
    }
    /* A card of its own: the sleeve over the words, the heart at the end of the title's line. */
    .now {
      grid-template-columns: minmax(0, 1fr) auto;
      align-items: start;
      align-content: start;
      gap: var(--space-4) var(--space-3);
      order: 0;
    }
    .sleeve {
      grid-column: 1 / -1;
    }
  }
  /* A small equalizer while a track plays; still when motion is reduced. */
  .eq {
    display: inline-flex;
    align-items: flex-end;
    gap: 2px;
    height: 10px;
  }
  .eq i {
    width: 2px;
    height: 100%;
    background: currentColor;
    transform-origin: bottom;
    animation: eq 900ms ease-in-out infinite alternate;
  }
  .eq i:nth-child(2) {
    animation-delay: -300ms;
  }
  .eq i:nth-child(3) {
    animation-delay: -600ms;
  }
  @keyframes eq {
    from {
      transform: scaleY(0.3);
    }
    to {
      transform: scaleY(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .eq i {
      animation: none;
    }
  }
  /* The way to the year in review: a second sentence at the foot of the page, the whole of it a link. */
  .retro {
    display: grid;
    justify-items: start;
    gap: var(--space-2);
    padding-top: var(--space-6);
    border-top: 1px solid var(--line);
  }
  .retro-over {
    color: var(--faint);
    font-size: var(--text-s);
  }
  .retro strong {
    font-size: var(--text-statement);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.03em;
  }
  .retro-lead {
    color: var(--muted);
    font-size: var(--text-lead);
  }
  .retro-go {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    margin-top: var(--space-3);
    font-size: var(--text-m);
    font-weight: 600;
  }
  .retro:hover .retro-go {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
</style>
