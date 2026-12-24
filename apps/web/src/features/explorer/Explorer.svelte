<!--
  Explore one period. First its ranking of artists, albums or tracks, or where its listens come from (tabs); then an artist as a full page (photo, the name
  large, a sentence with their figures, top tracks table, albums), an album (cover, tracks table) or a track (month by month, all time).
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
    PageHead,
    PeriodSelect,
    Section,
    Statement,
    Tabs,
    TrackTable,
  } from "../../ui/kit/index.ts";
  import { FirstLast } from "../listens/index.ts";
  import { explorerPath, pageArtist } from "../paths/index.ts";
  import Ranking from "./Ranking.svelte";
  import Sources from "./Sources.svelte";
  import type { ExplorerData } from "./load.ts";
  import {
    albumGroups,
    artistStatement,
    monthSeries,
    monthTicks,
    periodOptions,
    trackStatement,
  } from "./model.ts";

  let { data, owner }: { data: ExplorerData; owner: string } = $props();

  const periode = $derived(data.range);
  const { artiste, album, titre } = $derived(data.search);

  const views = $derived(
    (
      [
        ["artists", m.stat_artists()],
        ["albums", m.stat_albums()],
        ["tracks", m.stat_tracks()],
        ["sources", m.sources_title()],
      ] as const
    ).map(([vue, label]) => ({ label, href: explorerPath({ periode, vue }), current: vue === data.view })),
  );
  const depth = $derived(titre || album ? 2 : artiste ? 1 : 0);
</script>

{#snippet picker()}
  <PeriodSelect
    label={m.period_label()}
    value={periode}
    options={periodOptions()}
    href={(v) => explorerPath({ periode: v as typeof periode, vue: data.view, artiste, album, titre })}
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
    <PageHead kind={m.explore_views()} title={m.explore_title()} aside={picker} />
    <div class="tabs"><Tabs label={m.explore_views()} tabs={views} /></div>
    {#if data.view === "sources"}
      {#if data.sources}<Sources sources={data.sources} {periode} />{/if}
    {:else}
      {#key `${data.view} ${periode}`}
        <Ranking {owner} view={data.view} {periode} first={data.top} />
      {/key}
    {/if}
  </div>
{:else if titre && artiste}
  {@render trackStep(titre)}
{:else if album && artiste}
  {@render albumStep(artiste, album)}
{:else if artiste}
  {@render artistStep(artiste)}
{/if}

{#snippet artistStep(name: string)}
  {#if data.artist}
    {@const a = data.artist}
    <div class="page">
      <div class="pad artist-head">
        <div class="topline"><span class="kind">{m.field_artist()}</span>{@render picker()}</div>
        <header class="artist">
          <span class="photo"><Cover round lookup={{ kind: "artist", artist: a.artist }} /></span>
          <h1>{a.artist}</h1>
        </header>
        <Statement text={artistStatement(a, periode)} />
        {#if data.artistEver}<FirstLast artist={a.artist} listens={data.artistEver} />{/if}
      </div>

      <div class="pad stack">
        {#if a.topTracks.length > 0}
          <Section title={m.top_tracks()}>
            <TrackTable
              title={m.col_title()}
              extra={m.col_album()}
              value={m.col_listens()}
              items={a.topTracks.map((t) => ({
                title: t.track,
                extra: t.album ?? "",
                extraHref: t.album ? explorerPath({ periode, artiste: t.artist, album: t.album }) : undefined,
                detail: formatCount(t.listenCount),
                href: explorerPath({ periode, artiste: t.artist, titre: t.track }),
                // The sleeve is under the artist whose track it is, not the guest whose page this is.
                lookup: { kind: "album", artist: pageArtist(t.artist), album: t.album, track: t.track },
              }))}
            />
          </Section>
        {/if}
        {#each albumGroups(a.albums) as group (group.kind)}
          <Section
            title={group.kind === "albums" ? m.artist_albums() : m.artist_singles()}
          >
            <CoverGrid
              items={group.items.map((al) => ({
                title: al.album,
                detail: formatPlays(al.listenCount),
                href: explorerPath({ periode, artiste: al.artist, album: al.album }),
                mbid: al.releaseMbid,
                lookup: { kind: "album", artist: al.artist, album: al.album },
              }))}
            />
          </Section>
        {/each}
      </div>
    </div>
  {:else if data.artistEver}
    <!-- Not heard in the period: who it is and when they were heard, then the way to all time. -->
    <div class="page">
      <div class="pad artist-head">
        <div class="topline"><span class="kind">{m.field_artist()}</span>{@render picker()}</div>
        <header class="artist">
          <span class="photo"><Cover round lookup={{ kind: "artist", artist: data.artistEver.artist }} /></span>
          <h1>{data.artistEver.artist}</h1>
        </header>
        <FirstLast artist={data.artistEver.artist} listens={data.artistEver} />
      </div>
      {@render nothing(name)}
    </div>
  {:else}
    {@render nothing(name)}
  {/if}
{/snippet}

{#snippet albumStep(artist: string, name: string)}
  {#if data.album}
    {@const al = data.album}
    <div class="page">
      <div class="pad detail-head">
        <div class="topline"><span class="kind">{m.field_album()}</span>{@render picker()}</div>
        <header class="sleeve-hero">
          <span class="sleeve"><Cover lookup={{ kind: "album", artist: pageArtist(al.credit), album: al.album }} radius="var(--radius-l)" /></span>
          <div class="hero-text">
            <h1>{al.album}</h1>
            <a class="by" href={explorerPath({ periode, artiste: artist })}>
              <span class="tiny"><Cover small round lookup={{ kind: "artist", artist: al.artist }} /></span>{al.artist}
            </a>
          </div>
        </header>
        <Statement text={artistStatement({ listenCount: al.listenCount, trackCount: al.tracks.length }, periode)} />
      </div>
      <div class="pad stack">
        <Section title={m.top_tracks()}>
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
        </Section>
      </div>
    </div>
  {:else}
    {@render nothing(name)}
  {/if}
{/snippet}

{#snippet trackStep(name: string)}
  {#if data.track && data.track.listenCount > 0}
    {@const t = data.track}
    {@const ever = data.trackEver ?? t}
    {@const months = monthSeries(t.byMonth)}
    {@const ticks = monthTicks(months.map((x) => x.period))}
    {@const peak = months.reduce((best, x) => (x.listenCount > (best?.listenCount ?? 0) ? x : best), months[0])}
    <div class="page">
      <div class="pad detail-head">
        <div class="topline"><span class="kind">{m.field_track()}</span>{@render picker()}</div>
        <header class="sleeve-hero">
          <span class="sleeve"><Cover lookup={{ kind: "album", artist: pageArtist(t.credit), album: ever.album, track: t.track }} radius="var(--radius-l)" /></span>
          <div class="hero-text">
            <h1>{t.track}</h1>
            <a class="by" href={explorerPath({ periode, artiste: t.credit })}>
              <span class="tiny"><Cover small round lookup={{ kind: "artist", artist: pageArtist(t.credit) }} /></span>{t.credit}
            </a>
          </div>
        </header>
        <Statement
          text={trackStatement(
            t.listenCount,
            periode,
            peak && t.byMonth.length > 1 ? { month: formatPeriodMonth(peak.period), listenCount: peak.listenCount } : null,
          )}
        />
        <div class="dates">
          <Figures
            figures={[
              { label: m.stat_first(), value: ever.firstListenedAt ? formatDate(ever.firstListenedAt) : "—" },
              { label: m.stat_last(), value: ever.lastListenedAt ? formatDate(ever.lastListenedAt) : "—" },
            ]}
          />
        </div>
      </div>
      {#if months.length > 1}
        <div class="pad stack">
          <Section title={m.explore_by_month()}>
            <Bars
              height={180}
              ticks
              bars={months.map((x, i) => ({
                label: ticks[i] === "month" ? formatPeriodMonth(x.period) : ticks[i] === "year" ? x.period.slice(0, 4) : "",
                value: x.listenCount,
                title: `${formatPeriodMonth(x.period)} · ${formatPlays(x.listenCount)}`,
                highlight: x === peak,
              }))}
            />
          </Section>
        </div>
      {/if}
    </div>
  {:else if periode !== "all_time"}
    {@render nothing(name)}
  {:else}
    <div class="pad"><Empty>{m.explore_track_never()} ({name})</Empty></div>
  {/if}
{/snippet}

<style>
  .page {
    display: grid;
    gap: var(--space-6);
  }
  .page:has(.stack) {
    gap: var(--space-section);
  }
  .pad {
    padding: var(--page-top) var(--page-x) 0;
  }
  .stack {
    display: grid;
    gap: var(--space-section);
    padding-top: 0;
  }
  .tabs {
    min-width: 0;
    margin-top: 0;
  }
  .topline {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .kind {
    color: var(--faint);
    font-size: var(--text-s);
  }
  h1 {
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .link {
    display: block;
    margin-top: var(--space-2);
    color: var(--ink);
    font-weight: 600;
    text-decoration: underline;
  }

  /* An artist: the round photo, the name as large as the page allows, then their sentence. */
  .artist-head,
  .detail-head {
    display: grid;
    gap: var(--space-6);
  }
  .dates {
    padding-top: var(--space-5);
    border-top: 1px solid var(--line);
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
  .artist h1 {
    flex: 1 1 280px;
    min-width: 0;
    font-size: var(--text-display);
    line-height: 0.95;
    letter-spacing: -0.045em;
    text-wrap: balance;
  }

  /* An album or a track: its sleeve, then the title and its lines beside it. */
  .hero-text {
    display: grid;
    justify-items: start;
    gap: var(--space-3);
    min-width: 0;
  }
  .sleeve-hero {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-5) var(--space-6);
  }
  .sleeve {
    width: clamp(120px, 28vw, 220px);
    flex: none;
  }
  .sleeve-hero .hero-text {
    flex: 1 1 260px;
  }
  .sleeve-hero h1 {
    font-size: var(--text-title);
    line-height: 1;
    letter-spacing: -0.04em;
    text-wrap: balance;
  }
  .by {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    font-size: var(--text-lead);
    font-weight: 600;
  }
  .by:hover {
    text-decoration: underline;
  }
  .tiny {
    width: 28px;
  }
</style>
