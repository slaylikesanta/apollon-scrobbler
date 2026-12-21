<!--
  Explore one period. First the ranking of artists; then an artist as a full page (photo, name, figures,
  top tracks table, albums), an album (cover, tracks table) or a track (month by month, all time).
-->
<script lang="ts">
  import { formatCount, formatDate, formatPeriodMonth, formatPlays } from "../../lib/format/index.ts";
  import { rangeLabel } from "../../lib/ranges.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import {
    Bars,
    CoverGrid,
    Empty,
    Figures,
    Icon,
    type Item,
    PeriodSelect,
    Section,
    TrackRows,
    TrackTable,
  } from "../../ui/kit/index.ts";
  import { explorerPath } from "../paths/index.ts";
  import type { ExplorerData } from "./load.ts";
  import { albumGroups, periodOptions } from "./model.ts";

  let { data }: { data: ExplorerData } = $props();

  const periode = $derived(data.range);
  const { artiste, album, titre } = $derived(data.search);

  const artists: Item[] = $derived(
    data.artists.items.map((a) => ({
      title: a.artist,
      detail: formatPlays(a.listenCount),
      href: explorerPath({ periode, artiste: a.artist }),
      lookup: { kind: "artist", artist: a.artist },
    })),
  );
  const back = $derived(
    titre || album ? explorerPath({ periode, artiste }) : explorerPath({ periode }),
  );
  const depth = $derived(titre || album ? 2 : artiste ? 1 : 0);
</script>

{#snippet picker()}
  <PeriodSelect
    label={m.period_label()}
    value={periode}
    options={periodOptions()}
    href={(v) => explorerPath({ periode: v as typeof periode, artiste, album, titre })}
  />
{/snippet}

{#snippet nothing(name: string)}
  <div class="pad">
    <Empty>
      {m.explore_nothing({ name, period: rangeLabel(periode).toLowerCase() })}
      {#if periode !== "all_time"}
        <a class="link" href={explorerPath({ periode: "all_time", artiste, album, titre })}>{m.explore_all_time()}</a>
      {/if}
    </Empty>
  </div>
{/snippet}

{#if depth === 0}
  <div class="page pad">
    <header class="plain">
      <div>
        <span class="overline">{rangeLabel(periode)}</span>
        <h1>{m.explore_title()}</h1>
      </div>
      {@render picker()}
    </header>
    {#if artists.length > 0}
      <TrackRows items={artists} ranked round />
    {:else}
      <Empty>{m.period_empty()}</Empty>
    {/if}
  </div>
{:else if titre && artiste}
  {@render trackStep(artiste, titre)}
{:else if album && artiste}
  {@render albumStep(artiste, album)}
{:else if artiste}
  {@render artistStep(artiste)}
{/if}

{#snippet backLink(label: string)}
  <a class="back" href={back}><Icon name="back" size={16} />{label}</a>
{/snippet}

{#snippet artistStep(name: string)}
  {#if data.artist}
    {@const a = data.artist}
    <div class="page">
      <header class="photo-hero">
        <div class="photo" aria-hidden="true"><Cover lookup={{ kind: "artist", artist: a.artist }} radius="0" /></div>
        <div class="hero-text">
          {@render backLink(m.explore_title())}
          <h1>{a.artist}</h1>
          <p class="meta num">
            {formatPlays(a.listenCount)} · {rangeLabel(periode)} · {m.tracks_count({ count: formatCount(a.trackCount) })}
            {#if a.firstListenedAt}· {m.explore_since({ date: formatDate(a.firstListenedAt) })}{/if}
          </p>
        </div>
      </header>

      <div class="pad stack">
        {#if a.topTracks.length > 0}
          <Section title={m.top_tracks()} aside={picker}>
            <TrackTable
              title={m.col_title()}
              extra={m.col_album()}
              value={m.col_listens()}
              items={a.topTracks.map((t) => ({
                title: t.track,
                extra: t.album ?? "",
                extraHref: t.album ? explorerPath({ periode, artiste: a.artist, album: t.album }) : undefined,
                detail: formatCount(t.listenCount),
                href: explorerPath({ periode, artiste: a.artist, titre: t.track }),
                lookup: { kind: "album", artist: a.artist, album: t.album, track: t.track },
              }))}
            />
          </Section>
        {/if}
        {#each albumGroups(a.albums) as group, i (group.kind)}
          <Section
            title={group.kind === "albums" ? m.artist_albums() : m.artist_singles()}
            aside={i === 0 && a.topTracks.length === 0 ? picker : undefined}
          >
            <CoverGrid
              items={group.items.map((al) => ({
                title: al.album,
                detail: formatPlays(al.listenCount),
                href: explorerPath({ periode, artiste: a.artist, album: al.album }),
                mbid: al.releaseMbid,
                lookup: { kind: "album", artist: a.artist, album: al.album },
              }))}
            />
          </Section>
        {/each}
      </div>
    </div>
  {:else}
    <div class="pad">{@render backLink(m.explore_title())}</div>
    {@render nothing(name)}
  {/if}
{/snippet}

{#snippet albumStep(artist: string, name: string)}
  {#if data.album}
    {@const al = data.album}
    <div class="page pad tinted">
      <span class="tint" aria-hidden="true"><Cover lookup={{ kind: "album", artist: al.artist, album: al.album }} /></span>
      <div class="topline">{@render backLink(artist)}{@render picker()}</div>
      <header class="sleeve-hero">
        <span class="sleeve"><Cover lookup={{ kind: "album", artist: al.artist, album: al.album }} radius="var(--radius-s)" /></span>
        <div class="hero-text">
          <span class="overline num">{m.album_overline({ count: formatCount(al.tracks.length) })}</span>
          <h1>{al.album}</h1>
          <a class="by" href={explorerPath({ periode, artiste: artist })}>
            <span class="tiny"><Cover small round lookup={{ kind: "artist", artist: al.artist }} /></span>{al.artist}
          </a>
          <p class="meta num">{formatPlays(al.listenCount)} · {rangeLabel(periode)}</p>
        </div>
      </header>
      <TrackTable
        bare
        title={m.col_title()}
        extra={m.col_last()}
        value={m.col_listens()}
        items={al.tracks.map((t) => ({
          title: t.trackName,
          extra: formatDate(t.lastListenedAt),
          detail: formatCount(t.listenCount),
          href: explorerPath({ periode, artiste: artist, titre: t.trackName }),
        }))}
      />
    </div>
  {:else}
    <div class="pad">{@render backLink(artist)}</div>
    {@render nothing(name)}
  {/if}
{/snippet}

{#snippet trackStep(artist: string, name: string)}
  {#if data.track && data.track.listenCount > 0}
    {@const t = data.track}
    {@const peak = t.byMonth.reduce((best, x) => (x.listenCount > (best?.listenCount ?? 0) ? x : best), t.byMonth[0])}
    <div class="page pad tinted">
      <span class="tint" aria-hidden="true"><Cover lookup={{ kind: "album", artist: t.artist, track: t.track }} /></span>
      {@render backLink(artist)}
      <header class="sleeve-hero">
        <span class="sleeve"><Cover lookup={{ kind: "album", artist: t.artist, track: t.track }} radius="var(--radius-s)" /></span>
        <div class="hero-text">
          <span class="overline">{m.field_track()}</span>
          <h1>{t.track}</h1>
          <a class="by" href={explorerPath({ periode, artiste: artist })}>
            <span class="tiny"><Cover small round lookup={{ kind: "artist", artist: t.artist }} /></span>{t.artist}
          </a>
        </div>
      </header>
      <Figures
        figures={[
          { label: m.stat_listens_ever(), value: formatCount(t.listenCount) },
          { label: m.stat_first(), value: t.firstListenedAt ? formatDate(t.firstListenedAt) : "—" },
          { label: m.stat_last(), value: t.lastListenedAt ? formatDate(t.lastListenedAt) : "—" },
          { label: m.stat_peak_month(), value: peak ? formatPeriodMonth(peak.period) : "—" },
        ]}
      />
      {#if t.byMonth.length > 1}
        <Section title={m.explore_by_month()}>
          <Bars
            height={140}
            labelEvery={Math.max(1, Math.ceil(t.byMonth.length / 12))}
            bars={t.byMonth.map((x) => ({
              label: formatPeriodMonth(x.period),
              value: x.listenCount,
              title: `${formatPeriodMonth(x.period)} · ${formatPlays(x.listenCount)}`,
              highlight: x === peak,
            }))}
          />
        </Section>
      {/if}
    </div>
  {:else}
    <div class="pad">{@render backLink(artist)}</div>
    <div class="pad"><Empty>{m.explore_track_never()} ({name})</Empty></div>
  {/if}
{/snippet}

<style>
  .page {
    display: grid;
    gap: var(--space-6);
  }
  .pad {
    padding: var(--space-4) var(--page-x) 0;
  }
  .stack {
    display: grid;
    gap: var(--space-7);
    padding-top: 0;
  }
  .plain {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .plain > div {
    display: grid;
    justify-items: start;
    gap: var(--space-2);
    min-width: 0;
  }
  .topline {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .topline > :global(:last-child) {
    margin-left: auto;
  }
  h1 {
    font-size: var(--text-display);
    font-weight: 700;
    line-height: 1.05;
    letter-spacing: -0.03em;
    overflow-wrap: anywhere;
  }
  .meta {
    color: var(--muted);
    font-size: var(--text-m);
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    justify-self: start;
    color: var(--muted);
    font-size: var(--text-s);
    font-weight: 600;
  }
  .back:hover {
    color: var(--ink);
  }
  /* From 1024px the top bar has back and forward arrows: no second way back in the page. */
  @media (min-width: 1024px) {
    .back {
      display: none;
    }
  }
  .link {
    display: block;
    margin-top: var(--space-2);
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline;
  }

  .photo-hero {
    position: relative;
    display: grid;
    align-items: end;
    min-height: 300px;
    padding: var(--space-5) var(--page-x);
    overflow: hidden;
  }
  @media (min-width: 1024px) {
    .photo-hero {
      min-height: 360px;
    }
  }
  .photo {
    position: absolute;
    inset: 0;
    filter: brightness(0.68) saturate(0.9);
  }
  .photo :global(.cover) {
    width: 100%;
    height: 100%;
    aspect-ratio: auto;
  }
  .photo :global(img) {
    object-position: 50% 25%;
  }
  .photo::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      linear-gradient(to top, #000 0%, rgb(0 0 0 / 0%) 55%),
      linear-gradient(to right, rgb(0 0 0 / 70%) 0%, rgb(0 0 0 / 0%) 60%);
  }
  .hero-text {
    position: relative;
    display: grid;
    justify-items: start;
    gap: var(--space-2);
    min-width: 0;
  }
  .photo-hero .back,
  .photo-hero .meta {
    color: rgb(255 255 255 / 78%);
  }

  /* The header takes the colour of the cover: the cover itself, blurred, fading to black. */
  .tinted {
    position: relative;
    isolation: isolate;
  }
  .tint {
    position: absolute;
    z-index: -1;
    top: 0;
    left: 0;
    right: 0;
    height: 420px;
    overflow: hidden;
    opacity: 0.55;
    mask-image: linear-gradient(to bottom, #000 0%, transparent 100%);
  }
  .tint :global(.cover) {
    position: absolute;
    inset: -40%;
    width: 180%;
    aspect-ratio: auto;
    filter: blur(70px) saturate(1.3);
  }
  .sleeve-hero {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-5);
  }
  .sleeve {
    width: clamp(140px, 30vw, 220px);
    flex: none;
  }
  .sleeve-hero .hero-text {
    flex: 1 1 260px;
  }
  .by {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-m);
    font-weight: 700;
  }
  .by:hover {
    text-decoration: underline;
  }
  .tiny {
    width: 22px;
  }
</style>
