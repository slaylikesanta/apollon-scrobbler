<!--
  Explore one period. First its ranking of artists, albums or tracks, or where its listens come from (tabs); then an artist as a full page (photo, name,
  a sentence with their figures, top tracks, albums), an album (cover, tracks) or a track (month by month, all time).
-->
<script lang="ts">
  import {
    formatDate,
    formatDayString,
    formatPeriodMonth,
    formatPlays,
    formatWeekday,
  } from "../../lib/format/index.ts";
  import { rangeLabel } from "../../lib/ranges.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import {
    Bars,
    Empty,
    Figures,
    PeriodChips,
    Section,
    Statement,
    Tabs,
    TrackRows,
  } from "../../ui/kit/index.ts";
  import { FirstLast } from "../listens/index.ts";
  import { FreezeMoment } from "../moments/index.ts";
  import { explorerPath, pageArtist } from "../paths/index.ts";
  import { artistFacts, artistRows, creditRows, trackFacts } from "./about.ts";
  import About from "./About.svelte";
  import { albumFacts } from "./album.ts";
  import AlbumProgress from "./AlbumProgress.svelte";
  import ArtistLists from "./ArtistLists.svelte";
  import Ranking from "./Ranking.svelte";
  import Sources from "./Sources.svelte";
  import type { ExplorerData } from "./load.ts";
  import {
    artistStatement,
    daySeries,
    isDaily,
    isoDay,
    monthSeries,
    monthTicks,
    pastYears,
    periodOptions,
    trackStatement,
  } from "./model.ts";

  let { data, owner, canEdit = false }: { data: ExplorerData; owner: string; canEdit?: boolean } = $props();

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
  <PeriodChips
    value={periode}
    options={periodOptions()}
    years={pastYears(data.years, new Date().getUTCFullYear(), periode)}
    href={(v) => explorerPath({ periode: v as typeof periode, vue: data.view, artiste, album, titre })}
  />
{/snippet}

{#snippet nothing(name: string)}
    <Empty>
      {m.explore_nothing({ name, period: rangeLabel(periode).toLowerCase() })}
      {#if periode !== "all_time"}
        <a class="link" href={explorerPath({ periode: "all_time", artiste, album, titre })}>{m.explore_all_time()}</a>
      {/if}
    </Empty>
{/snippet}

{#if depth === 0}
  <div class="page tabbed">
    <div class="head">
      <Tabs variant="primary" label={m.explore_views()} tabs={views} />
      {@render picker()}
    </div>
    {#if data.view === "sources"}
      {#if data.sources}<Sources sources={data.sources} {periode} />{/if}
    {:else}
      {#key `${data.view} ${periode}`}
        <Ranking {owner} view={data.view} {periode} first={data.top} />
      {/key}
    {/if}
  </div>
{:else if artiste}
  <div class="page">
    {#if titre}{@render trackStep(titre)}
    {:else if album}{@render albumStep(artiste, album)}
    {:else}{@render artistStep(artiste)}{/if}
  </div>
{/if}

{#snippet artistLine()}
  <!-- The line keeps its room while the catalogues answer. -->
  <p class="mtrl-body-medium quiet num facts">{#await data.artistInfo then info}{#if info}{artistFacts(info)}{/if}{/await}</p>
{/snippet}

{#snippet aboutArtist()}
  {#await data.artistInfo then info}
    {#if info}
      {#await data.artistMembers}
        <About title={m.about_title()} story={info.story} rows={artistRows(info)} />
      {:then members}
        <About title={m.about_title()} story={info.story} rows={artistRows(info, members ?? undefined)} />
      {/await}
    {/if}
  {/await}
{/snippet}

{#snippet aboutAlbum()}
  {#await data.albumStory then story}
    {#if story}<About title={m.about_title()} {story} />{/if}
  {/await}
{/snippet}

{#snippet credits()}
  {#await data.trackCredits then found}
    {#if found}<About title={m.about_credits()} rows={creditRows(found)} source={found.source} />{/if}
  {/await}
{/snippet}

{#snippet artistStep(name: string)}
  {#if data.artist}
    {@const a = data.artist}
    <div class="stack">
      <div class="head">
        <span class="mtrl-label-large quiet">{m.field_artist()}</span>
        <header class="artist">
          <span class="photo"><Cover round lookup={{ kind: "artist", artist: a.artist }} /></span>
          <h1 class="mtrl-display-small">{a.artist}</h1>
        </header>
        {@render artistLine()}
        <div class="reading">
          {@render picker()}
          <Statement text={artistStatement(a, periode)} />
        </div>
        {#if data.artistEver}<FirstLast artist={a.artist} listens={data.artistEver} />{/if}
        <FreezeMoment artist={a.artist} count={data.artistMoments} {canEdit} />
      </div>

      {#key `${a.artist} ${periode}`}
        <div class="stack">
          {@render aboutArtist()}
          <ArtistLists {owner} first={a} {periode} types={data.releaseTypes} />
        </div>
      {/key}
    </div>
  {:else if data.artistEver}
    <!-- Not heard in the period: who it is and when they were heard, then the way to all time. -->
    <div class="stack">
      <div class="head">
        <span class="mtrl-label-large quiet">{m.field_artist()}</span>
        <header class="artist">
          <span class="photo"><Cover round lookup={{ kind: "artist", artist: data.artistEver.artist }} /></span>
          <h1 class="mtrl-display-small">{data.artistEver.artist}</h1>
        </header>
        {@render artistLine()}
        <div class="reading">{@render picker()}{@render nothing(name)}</div>
        <FirstLast artist={data.artistEver.artist} listens={data.artistEver} />
        <FreezeMoment artist={data.artistEver.artist} count={data.artistMoments} {canEdit} />
      </div>
      <div class="stack">{@render aboutArtist()}</div>
    </div>
  {:else}
    {@render nothing(name)}
  {/if}
{/snippet}

{#snippet albumHead(artist: string, al: NonNullable<ExplorerData["album"]>)}
  <span class="mtrl-label-large quiet">{m.field_album()}</span>
  <header class="sleeve-hero">
    <span class="sleeve"><Cover lookup={{ kind: "album", artist: pageArtist(al.credit), album: al.album }} radius="var(--mtrl-sys-shape-corner-large)" /></span>
    <div class="hero-text">
      <h1 class="mtrl-display-small">{al.album}</h1>
      <a class="by mtrl-title-medium" href={explorerPath({ periode, artiste: artist })}>
        <span class="tiny"><Cover small round lookup={{ kind: "artist", artist: al.artist }} /></span>{al.artist}
      </a>
      <!-- The line keeps its room while the catalogue answers. -->
      <p class="mtrl-body-medium quiet num facts">
        {#await data.albumInfo then info}{#if info}{albumFacts(info)}{/if}{/await}
      </p>
    </div>
  </header>
{/snippet}

{#snippet progress()}
  {#await data.albumInfo then info}
    {#if info && info.trackCount > 1}<AlbumProgress {info} />{/if}
  {/await}
{/snippet}

{#snippet albumStep(artist: string, name: string)}
  {#if data.album}
    {@const al = data.album}
    <div class="stack">
      <div class="head">
        {@render albumHead(artist, al)}
        <div class="reading">
          {@render picker()}
          <Statement text={artistStatement({ listenCount: al.listenCount, trackCount: al.tracks.length }, periode)} />
        </div>
      </div>
      <div class="stack">
        <Section title={m.top_tracks()}>
          <TrackRows
            ranked
            bare
            items={al.tracks.map((t) => ({
              title: t.trackName,
              extra: `${m.stat_last()} : ${formatDate(t.lastListenedAt)}`,
              detail: formatPlays(t.listenCount),
              href: explorerPath({ periode, artiste: artist, titre: t.trackName }),
            }))}
          />
        </Section>
        {@render progress()}
        {@render aboutAlbum()}
      </div>
    </div>
  {:else if data.albumEver}
    <!-- Not heard in the period: the album as it is, then the way to all time. -->
    <div class="stack">
      <div class="head">
        {@render albumHead(artist, data.albumEver)}
        <div class="reading">{@render picker()}{@render nothing(name)}</div>
      </div>
      <div class="stack">{@render progress()}{@render aboutAlbum()}</div>
    </div>
  {:else}
    {@render nothing(name)}
  {/if}
{/snippet}

{#snippet trackHead(t: NonNullable<ExplorerData["track"]>, ever: NonNullable<ExplorerData["track"]>)}
  <span class="mtrl-label-large quiet">{m.field_track()}</span>
  <header class="sleeve-hero">
    <span class="sleeve"><Cover lookup={{ kind: "album", artist: pageArtist(t.credit), album: ever.album, track: t.track }} radius="var(--mtrl-sys-shape-corner-large)" /></span>
    <div class="hero-text">
      <h1 class="mtrl-display-small">{t.track}</h1>
      <a class="by mtrl-title-medium" href={explorerPath({ periode, artiste: t.credit })}>
        <span class="tiny"><Cover small round lookup={{ kind: "artist", artist: pageArtist(t.credit) }} /></span>{t.credit}
      </a>
      <p class="mtrl-body-medium quiet num facts">{#await data.trackInfo then info}{#if info}{trackFacts(info, ever.album)}{/if}{/await}</p>
    </div>
  </header>
{/snippet}

{#snippet trackDates(ever: NonNullable<ExplorerData["track"]>)}
    <Figures
      figures={[
        { label: m.stat_first(), value: ever.firstListenedAt ? formatDate(ever.firstListenedAt) : "—" },
        { label: m.stat_last(), value: ever.lastListenedAt ? formatDate(ever.lastListenedAt) : "—" },
      ]}
    />
{/snippet}

{#snippet trackStep(name: string)}
  {#if data.track && data.track.listenCount > 0}
    {@const t = data.track}
    {@const ever = data.trackEver ?? t}
    {@const months = monthSeries(t.byMonth)}
    {@const ticks = monthTicks(months.map((x) => x.period))}
    {@const peak = months.reduce((best, x) => (x.listenCount > (best?.listenCount ?? 0) ? x : best), months[0])}
    <!-- A week or a month day by day, from its first day to today. -->
    {@const days = isDaily(periode) ? daySeries(t.byDay, isoDay(t.from, data.utcOffset), isoDay(t.to, data.utcOffset)) : []}
    {@const best = days.reduce((top, x) => (x.listenCount > (top?.listenCount ?? 0) ? x : top), days[0])}
    <div class="stack">
      <div class="head">
        {@render trackHead(t, ever)}
        <div class="reading">
          {@render picker()}
          <Statement
            text={trackStatement(
              t.listenCount,
              periode,
              peak && t.byMonth.length > 1 ? { month: formatPeriodMonth(peak.period), listenCount: peak.listenCount } : null,
            )}
          />
        </div>
        {@render trackDates(ever)}
      </div>
      {#if days.length > 1}
        <div class="stack">
          <Section title={m.explore_by_day()}>
            <Bars
              height={180}
              ticks={days.length > 7}
              bars={days.map((x, i) => ({
                label:
                  days.length <= 7
                    ? formatWeekday(x.period)
                    : i === 0 || i === days.length - 1 || (i % 7 === 0 && i < days.length - 4)
                      ? formatDayString(x.period)
                      : "",
                value: x.listenCount,
                title: `${formatWeekday(x.period)} ${formatDayString(x.period)} · ${formatPlays(x.listenCount)}`,
                highlight: x === best,
              }))}
            />
          </Section>
        </div>
      {:else if months.length > 1}
        <div class="stack">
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
      <div class="stack">{@render credits()}</div>
    </div>
  {:else if data.trackEver && data.trackEver.listenCount > 0}
    <!-- Not heard in the period: the track as it is and when it was heard, then the way to all time. -->
    <div class="stack">
      <div class="head">
        {@render trackHead(data.trackEver, data.trackEver)}
        <div class="reading">{@render picker()}{@render nothing(name)}</div>
        {@render trackDates(data.trackEver)}
      </div>
      <div class="stack">{@render credits()}</div>
    </div>
  {:else if periode !== "all_time"}
    {@render nothing(name)}
  {:else}
    <Empty>{m.explore_track_never()} ({name})</Empty>
  {/if}
{/snippet}

<style>
  .head {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--mtrl-space-300);
    min-width: 0;
  }
  .stack {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--section-gap);
  }
  /* The period, right above what it changes. */
  .reading {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--mtrl-space-100);
    min-width: 0;
  }
  .stack:empty {
    display: none;
  }
  h1 {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .link {
    display: block;
    margin-top: var(--mtrl-space-100);
  }

  /* An artist: the round photo, then the name. An album or a track: its sleeve, then the title and its lines beside it. */
  .artist,
  .sleeve-hero {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--mtrl-space-200) var(--mtrl-space-300);
  }
  .artist h1,
  .hero-text {
    flex: 1 1 260px;
  }
  .photo {
    width: clamp(96px, 16vw, 160px);
    flex: none;
  }
  .sleeve {
    width: clamp(120px, 28vw, 200px);
    flex: none;
  }
  .hero-text {
    display: grid;
    justify-items: start;
    gap: var(--mtrl-space-100);
    min-width: 0;
  }
  .by {
    display: inline-flex;
    align-items: center;
    gap: var(--mtrl-space-100);
    color: inherit;
    text-decoration: none;
  }
  .facts {
    min-height: 20px;
  }
  .tiny {
    width: 32px;
    flex: none;
  }
</style>
