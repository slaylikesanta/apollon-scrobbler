<!--
  The year in review, from one request: the year and the others to go to, the year in figures, top
  artists, albums and tracks, the rhythm (months, hours or weekdays in one chart), discoveries, records.
-->
<script lang="ts">
  import type { Wrapped } from "../../api/index.ts";
  import { formatCount, formatDate, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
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
    Tabs,
    TrackRows,
    TrackTable,
  } from "../../ui/kit/index.ts";
  import { explorerPath, retrospectivePath, yearListPath, type YearListSlug } from "../paths/index.ts";
  import { isTimed } from "./lists.ts";
  import {
    dayChart,
    hourChart,
    minutesOrPlays,
    monthChart,
    favourites,
    records,
    yearHero,
    yearFigures,
    yearTabs,
  } from "./model.ts";

  let { w, years, thisYear }: { w: Wrapped; years: number[]; thisYear: number } = $props();

  const current = $derived(w.year === thisYear);
  // The explorer's periods are relative: only this year can be opened there.
  const periode = $derived(current ? ("this_year" as const) : ("all_time" as const));

  /** The link to a full list, when the review shows only the start of it. */
  const all = (list: YearListSlug, total: number, shown: number) =>
    total > shown
      ? { href: yearListPath(w.year, list), more: m.see_all_count({ count: formatCount(total) }) }
      : {};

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
</script>

<div class="page">
  <header class="head">
    <h1 class="num">
      {w.listenCount > 0 ? `${m.nav_retro()} ${w.year}` : m.retro_empty({ year: w.year })}
    </h1>
    <div class="years">
      <Tabs
        label={m.retro_years()}
        tabs={yearTabs(years, w.year, (y) => retrospectivePath(y === thisYear ? undefined : y))}
      />
    </div>
  </header>

  {#if w.listenCount > 0}
    <Section title={m.retro_in_brief()}>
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
      <Section title={m.top_artists()} arrows {...all("artistes", w.topCounts.artists, artists.length + moreArtists.length)}>
        <Carousel items={[...artists, ...moreArtists]} round ranked />
      </Section>
    {/if}

    {#if albums.length > 0}
      <Section title={m.top_albums()} arrows {...all("albums", w.topCounts.releases, albums.length)}>
        <Carousel items={albums} ranked />
      </Section>
    {/if}

    {#if tracks.length > 0}
      <Section title={m.top_tracks()} {...all("titres", w.topCounts.recordings, tracks.length)}>
        <TrackTable items={tracks} title={m.col_title()} extra={m.col_album()} value={isTimed(w.topTracks) ? m.col_time_listened() : m.col_listens()} />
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
          <Section title={m.retro_new_artists()} {...all("nouveaux-artistes", w.newArtists, discoveries.length)}>
            <TrackRows items={discoveries} round />
          </Section>
        {/if}
        {#if newTracks.length > 0}
          <Section title={m.retro_new_tracks()} {...all("nouveaux-titres", w.newTracks, newTracks.length)}>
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
  .head {
    display: grid;
    gap: var(--space-5);
    min-width: 0;
  }
  .years {
    min-width: 0;
  }
  h1 {
    font-size: var(--text-page);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.02em;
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
    color: var(--muted);
    font-size: var(--text-lead);
    font-weight: 500;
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
