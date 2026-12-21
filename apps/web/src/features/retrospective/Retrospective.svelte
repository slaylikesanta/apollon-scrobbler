<!--
  The year in review, from one request: the year over the top artist's photo, the year in figures, top
  artists, albums and tracks, the rhythm (months, hours or weekdays in one chart), discoveries, records.
-->
<script lang="ts">
  import type { Wrapped } from "../../api/index.ts";
    import { formatCount, formatDate, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import {
    Bars,
    Empty,
    Facts,
    Figures,
    Highlights,
    type Item,
    PeriodSelect,
    Carousel,
    Section,
    TrackRows,
    TrackTable,
  } from "../../ui/kit/index.ts";
  import { explorerPath, retrospectivePath } from "../paths/index.ts";
  import {
    dayChart,
    hourChart,
    minutesOrPlays,
    monthChart,
    favourites,
    records,
    yearHero,
    yearChoices,
    yearFigures,
  } from "./model.ts";

  let { w, thisYear }: { w: Wrapped; thisYear: number } = $props();

  const current = $derived(w.year === thisYear);
  // The explorer's periods are relative: only this year can be opened there.
  const periode = $derived(current ? ("this_year" as const) : ("all_time" as const));
  const years = $derived(
    yearChoices(w.firstYear, thisYear).map((y) => ({ value: String(y), label: String(y) })),
  );

  const artists: Item[] = $derived(
    w.topArtists.slice(0, 5).map((a) => ({
      title: a.artist,
      detail: minutesOrPlays(a.listeningTimeMs, a.listenCount),
      href: explorerPath({ periode, artiste: a.artist }),
      lookup: { kind: "artist", artist: a.artist },
    })),
  );
  const moreArtists: Item[] = $derived(
    w.topArtists.slice(5, 10).map((a) => ({
      title: a.artist,
      detail: minutesOrPlays(a.listeningTimeMs, a.listenCount),
      href: explorerPath({ periode, artiste: a.artist }),
      lookup: { kind: "artist", artist: a.artist },
    })),
  );
  const albums: Item[] = $derived(
    w.topAlbums.slice(0, 10).map((a) => ({
      title: a.album,
      subtitle: a.artist,
      subtitleHref: explorerPath({ periode, artiste: a.artist }),
      detail: minutesOrPlays(a.listeningTimeMs, a.listenCount),
      href: explorerPath({ periode, artiste: a.artist, album: a.album }),
      lookup: { kind: "album", artist: a.artist, album: a.album },
    })),
  );
  const tracks: Item[] = $derived(
    w.topTracks.slice(0, 10).map((t) => ({
      title: t.track,
      subtitle: t.artist,
      subtitleHref: explorerPath({ periode, artiste: t.artist }),
      detail: minutesOrPlays(t.listeningTimeMs, t.listenCount),
      href: explorerPath({ periode: "all_time", artiste: t.artist, titre: t.track }),
      extra: t.album ?? "",
      lookup: { kind: "album", artist: t.artist, album: t.album, track: t.track },
    })),
  );
  const discoveries: Item[] = $derived(
    w.topDiscoveries.slice(0, 5).map((d) => ({
      title: d.artistName,
      subtitle: m.retro_found_on({ date: formatDate(d.firstListenedAt) }),
      detail: formatPlays(d.listenCount),
      href: explorerPath({ periode, artiste: d.artistName }),
      lookup: { kind: "artist", artist: d.artistName },
    })),
  );
  const newTracks: Item[] = $derived(
    w.topNewTracks.slice(0, 5).map((d) => ({
      title: d.trackName ?? "",
      subtitle: d.artistName,
      subtitleHref: explorerPath({ periode, artiste: d.artistName }),
      detail: formatPlays(d.listenCount),
      href: explorerPath({ periode: "all_time", artiste: d.artistName, titre: d.trackName ?? undefined }),
      lookup: { kind: "album", artist: d.artistName, album: d.releaseName, track: d.trackName },
    })),
  );

  const hero = $derived(yearHero(w));
  const figures = $derived(yearFigures(w));
  const charts = $derived({ months: monthChart(w), hours: hourChart(w), days: dayChart(w) });
  let rhythm: "months" | "hours" | "days" = $state("months");
  const chart = $derived(charts[rhythm]);
  const favouriteCards = $derived(favourites(w, periode));
  const recordRows = $derived(records(w));
  const top = $derived(w.topArtists[0]);
</script>

<div class="page">
  <header class="hero">
    {#if top}
      <div class="hero-photo" aria-hidden="true">
        <Cover lookup={{ kind: "artist", artist: top.artist }} radius="0" />
      </div>
    {/if}
    <div class="hero-text">
      {#if w.listenCount > 0}
        <h1 class="num">{m.nav_retro()} {w.year}</h1>
        {#if top}
          <p class="meta">{m.retro_headline({ artist: top.artist, amount: minutesOrPlays(top.listeningTimeMs, top.listenCount) })}</p>
        {/if}
      {:else}
        <h1>{m.retro_empty({ year: w.year })}</h1>
        <PeriodSelect
          label={m.retro_years()}
          value={String(w.year)}
          options={years}
          href={(y) => retrospectivePath(Number(y) === thisYear ? undefined : Number(y))}
        />
      {/if}
    </div>
  </header>


  {#if w.listenCount > 0}
    <Section title={m.retro_in_brief()}>
      {#snippet aside()}
      <PeriodSelect
        label={m.retro_years()}
        value={String(w.year)}
        options={years}
        href={(y) => retrospectivePath(Number(y) === thisYear ? undefined : Number(y))}
      />
      {/snippet}
      <div class="brief">
        <div class="hero-figure">
          <strong class="num">{hero.value}</strong>
          <span class="hero-label">{hero.label}</span>
          <p class="hero-line num">{hero.line}</p>
        </div>
        <Figures figures={figures} />
      </div>
    </Section>

    {#if artists.length > 0}
      <Section title={m.top_artists()} arrows>
        <Carousel items={[...artists, ...moreArtists]} round ranked />
      </Section>
    {/if}

    {#if albums.length > 0}
      <Section title={m.top_albums()} arrows>
        <Carousel items={albums} ranked />
      </Section>
    {/if}

    {#if tracks.length > 0}
      <Section title={m.top_tracks()}>
        <TrackTable items={tracks} title={m.col_title()} extra={m.col_album()} value={m.col_time_listened()} />
      </Section>
    {/if}

    <Section title={m.retro_rhythm()}>
      {#snippet aside()}
        <PeriodSelect
          label={m.retro_rhythm()}
          value={rhythm}
          options={[
            { value: "months", label: m.retro_tab_months() },
            { value: "hours", label: m.retro_tab_hours() },
            { value: "days", label: m.retro_tab_days() },
          ]}
          onchange={(v) => {
            if (v === "months" || v === "hours" || v === "days") rhythm = v;
          }}
        />
      {/snippet}
      <div class="rhythm">
        {#key rhythm}
          <Bars bars={chart.bars} height={180} labelEvery={rhythm === "hours" ? 6 : 1} />
        {/key}
        {#if chart.takeaway}<p class="takeaway">{chart.takeaway}</p>{/if}
      </div>
    </Section>

    {#if discoveries.length > 0 || newTracks.length > 0}
      <div class="habits">
        {#if discoveries.length > 0}
          <Section title={`${m.retro_new_artists()} · ${formatCount(w.newArtists)}`}>
            <TrackRows items={discoveries} round />
          </Section>
        {/if}
        {#if newTracks.length > 0}
          <Section title={`${m.retro_new_tracks()} · ${formatCount(w.newTracks)}`}>
            <TrackRows items={newTracks} />
          </Section>
        {/if}
      </div>
    {/if}

    {#if favouriteCards.length > 0}
      <Section title={m.retro_favourites({ year: w.year })}>
        <Highlights items={favouriteCards} />
      </Section>
    {/if}

    {#if recordRows.length > 0}
      <Section title={m.retro_records_title()}>
        <Facts facts={recordRows} />
      </Section>
    {/if}
  {:else}
    <Empty>{m.retro_empty({ year: w.year })}</Empty>
  {/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-7);
    padding: var(--space-4) var(--page-x) 0;
  }
  @media (min-width: 1024px) {
    .page {
      padding-top: var(--space-5);
    }
  }
  .hero {
    position: relative;
    display: grid;
    align-items: end;
    min-height: 320px;
    margin: calc(-1 * var(--space-4)) calc(-1 * var(--page-x)) 0;
    padding: var(--space-6) var(--page-x) var(--space-5);
    overflow: hidden;
  }
  .hero-photo {
    position: absolute;
    inset: 0;
    filter: brightness(0.68) saturate(0.9);
  }
  .hero-photo :global(.cover) {
    width: 100%;
    height: 100%;
    aspect-ratio: auto;
  }
  .hero-photo :global(img) {
    object-position: 50% 25%;
  }
  .hero-photo::after {
    content: "";
    position: absolute;
    inset: 0;
    background:
      linear-gradient(to top, #000 0%, rgb(0 0 0 / 0%) 55%),
      linear-gradient(to right, rgb(0 0 0 / 70%) 0%, rgb(0 0 0 / 0%) 60%);
  }
  @media (min-width: 1024px) {
    .hero {
      min-height: 380px;
    }
  }
  .hero-text {
    position: relative;
    display: grid;
    justify-items: start;
    gap: var(--space-2);
  }
  h1 {
    font-size: var(--text-display);
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.035em;
  }
  .meta {
    color: rgb(255 255 255 / 75%);
    font-size: var(--text-m);
    line-height: 1.5;
  }
  .brief {
    display: grid;
    gap: var(--space-5);
  }
  .hero-figure {
    display: grid;
    gap: 2px;
  }
  .hero-figure strong {
    font-size: var(--text-display);
    font-weight: 700;
    letter-spacing: -0.035em;
    line-height: 1;
  }
  .hero-label {
    font-size: var(--text-lead);
    font-weight: 600;
  }
  .hero-line {
    margin-top: var(--space-2);
    color: var(--muted);
    font-size: var(--text-l);
  }
  .rhythm {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
  }
  .rhythm > :global(.chart) {
    justify-self: stretch;
  }
  .takeaway {
    color: var(--muted);
    font-size: var(--text-l);
  }

  .habits {
    display: grid;
    gap: var(--space-7);
  }
  @media (min-width: 1100px) {
    .habits {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-6);
    }
  }

</style>
