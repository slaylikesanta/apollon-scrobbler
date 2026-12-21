<!--
  The home: what plays now (or played last), the period in brief (three figures), top artists (round
  photos) and albums (square covers) in rows that scroll, top tracks, the last listens, and a card
  leading to the year in review.
-->
<script lang="ts">
  import type { TopItem } from "../../api/index.ts";
  import { formatAgo, formatCount, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Button } from "@ui-sdk/svelte/button";
  import { Carousel, Empty, type Figure, Figures, Icon, type Item, PeriodSelect, Section, TrackTable } from "../../ui/kit/index.ts";
  import { periodOptions } from "../explorer/model.ts";
  import { isLoved, lovedSet } from "../favourites/index.ts";
  import { ListenList, love, unlove } from "../listens/index.ts";
  import { explorerPath, historyPath, homePath, retrospectivePath } from "../paths/index.ts";
  import type { HomeData } from "./load.ts";
  import { summaryBand } from "./model.ts";

  let { data, owner }: { data: HomeData; owner: boolean } = $props();

  const periode = $derived(data.period);
  const year = new Date().getUTCFullYear();

  const artists: Item[] = $derived(
    data.artists.map((a) => ({
      title: a.artist,
      detail: formatPlays(a.listenCount),
      href: explorerPath({ periode, artiste: a.artist }),
      lookup: { kind: "artist", artist: a.artist },
    })),
  );
  const albums: Item[] = $derived(
    data.albums.map((a: TopItem) => ({
      title: a.album ?? "",
      subtitle: a.artist,
      subtitleHref: explorerPath({ periode, artiste: a.artist }),
      detail: formatPlays(a.listenCount),
      href: explorerPath({ periode, artiste: a.artist, album: a.album ?? undefined }),
      mbid: a.mbids?.release,
      lookup: { kind: "album", artist: a.artist, album: a.album },
    })),
  );
  const tracks: Item[] = $derived(
    data.tracks.map((t) => ({
      title: t.track ?? "",
      subtitle: t.artist,
      subtitleHref: explorerPath({ periode, artiste: t.artist }),
      extra: t.album ?? "",
      extraHref: t.album ? explorerPath({ periode, artiste: t.artist, album: t.album }) : undefined,
      detail: formatCount(t.listenCount),
      href: explorerPath({ periode: "all_time", artiste: t.artist, titre: t.track ?? undefined }),
      mbid: t.mbids?.release,
      lookup: { kind: "album", artist: t.artist, album: t.album, track: t.track },
    })),
  );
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
  const band: Figure[] = $derived(summaryBand(data, periode));
</script>

<div class="page">
  {#if latest && t && sleeve}
    <header class="now">
      <div class="tint" aria-hidden="true"><Cover mbid={t.mbids?.release} lookup={sleeve} /></div>
      <a class="sleeve" href={explorerPath({ periode: "all_time", artiste: t.artist, titre: t.track })} tabindex="-1" aria-hidden="true">
        <Cover mbid={t.mbids?.release} lookup={sleeve} fallback={{ kind: "artist", artist: t.artist }} radius="var(--radius-m)" />
      </a>
      <div class="now-text">
        <span class={["overline", { live: latest.live }]}>
          {#if latest.live}<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>{m.now_playing()}
          {:else}{m.home_last_played({ when: formatAgo(latest.at ?? 0) })}{/if}
        </span>
        <h1><a href={explorerPath({ periode: "all_time", artiste: t.artist, titre: t.track })}>{t.track}</a></h1>
        <p class="by">
          <a href={explorerPath({ periode: "all_time", artiste: t.artist })}>{t.artist}</a>{#if t.album}<span class="sep">·</span><a href={explorerPath({ periode: "all_time", artiste: t.artist, album: t.album })}>{t.album}</a>{/if}
        </p>
        <div class="actions">
          {#if owner}
            <Button type="button" data-variant="quiet" aria-pressed={isFav} onclick={() => (isFav ? unlove(t) : love(t))}>
              <Icon name="heart" size={16} filled={isFav} />{isFav ? m.unlove() : m.love()}
            </Button>
          {/if}
          <!-- A link that looks like the quiet buttons beside it. -->
          <a href={explorerPath({ periode: "all_time", artiste: t.artist })} data-slot="button" data-variant="quiet">{m.home_open_artist()}</a>
        </div>
      </div>
    </header>
  {/if}

  <Section title={m.home_summary()}>
    {#snippet aside()}
      <PeriodSelect
        label={m.period_label()}
        value={periode}
        options={periodOptions()}
        href={(v) => homePath(v as typeof periode)}
      />
    {/snippet}
    {#if empty}
      <Empty>{m.period_empty()}</Empty>
    {:else}
      <Figures figures={band} />
    {/if}
  </Section>

  {#if artists.length > 0}
    <Section title={m.top_artists()} href={explorerPath({ periode })} arrows>
      <Carousel items={artists} round />
    </Section>
  {/if}

  {#if albums.length > 0}
    <Section title={m.top_albums()} href={explorerPath({ periode })} arrows>
      <Carousel items={albums} />
    </Section>
  {/if}

  {#if tracks.length > 0}
    <Section title={m.top_tracks()} href={explorerPath({ periode })}>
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

  <a class="retro" href={retrospectivePath()}>
    <span class="retro-text">
      <span class="overline">{m.nav_retro()}</span>
      <strong>{m.home_retro({ year })}</strong>
      <span class="retro-lead">{m.home_retro_lead()}</span>
    </span>
    <span class="retro-go">{m.home_retro_open({ year })}</span>
  </a>
</div>

<style>
  /* One rhythm: 40px between sections at every size. */
  .page {
    display: grid;
    gap: 40px;
    padding: var(--space-5) var(--page-x) 0;
  }
  /* What plays now (or played last): a band across the page, tinted by its sleeve. */
  .now {
    position: relative;
    isolation: isolate;
    display: flex;
    align-items: flex-end;
    gap: var(--space-5);
    margin: calc(-1 * var(--space-5)) calc(-1 * var(--page-x)) 0;
    padding: var(--space-6) var(--page-x) 0;
  }
  .tint {
    position: absolute;
    z-index: -1;
    inset: 0 0 -40px;
    overflow: hidden;
    opacity: 0.5;
    mask-image: linear-gradient(to bottom, #000 0%, transparent 100%);
  }
  .tint :global(.cover) {
    position: absolute;
    inset: -40%;
    width: 180%;
    aspect-ratio: auto;
    filter: blur(70px) saturate(1.3);
  }
  .sleeve {
    width: clamp(112px, 14vw, 180px);
    flex: none;
    box-shadow: 0 12px 32px rgb(0 0 0 / 45%);
  }
  .now-text {
    display: grid;
    gap: var(--space-2);
    min-width: 0;
  }
  .overline {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  h1 {
    overflow: hidden;
    font-size: var(--text-page);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.02em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  h1 a:hover,
  .by a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .by {
    overflow: hidden;
    color: var(--muted);
    font-size: var(--text-l);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .by a:first-child {
    color: var(--ink);
    font-weight: 600;
  }
  .sep {
    margin: 0 6px;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  .actions :global([data-slot="button"]) {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 14px;
    font-size: var(--text-m);
  }
  .live {
    color: var(--accent);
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
  .eq i {
    transform-origin: bottom;
  }
  @media (prefers-reduced-motion: reduce) {
    .eq i {
      animation: none;
    }
  }
  @media (max-width: 599px) {
    .now {
      gap: var(--space-4);
      padding-top: var(--space-5);
    }
    h1 {
      font-size: var(--text-section);
      white-space: normal;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
    }
  }
  /* The way to the year in review: one card, the whole of it a link, with its button on the right. */
  .retro {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-4);
    padding: var(--space-5);
    border-radius: var(--radius-l);
    background: var(--chip);
    transition: background-color 120ms;
  }
  .retro:hover {
    background: #262626;
  }
  .retro-text {
    display: grid;
    gap: 4px;
  }
  .retro-text strong {
    font-size: var(--text-section);
    font-weight: 700;
  }
  .retro-lead {
    color: var(--muted);
    font-size: var(--text-l);
  }
  .retro-go {
    display: inline-flex;
    align-items: center;
    height: 36px;
    padding: 0 18px;
    border-radius: 999px;
    background: var(--ink);
    color: #000;
    font-size: var(--text-m);
    font-weight: 600;
  }
  .retro:hover .retro-go {
    background: #e2e2e2;
  }
</style>
