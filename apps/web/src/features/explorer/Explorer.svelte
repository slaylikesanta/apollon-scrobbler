<!--
  Explore one period. First its ranking of artists, albums or tracks (tabs); then an artist as a full page (photo, the name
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
    PeriodSelect,
    Section,
    Statement,
    Tabs,
    TrackTable,
  } from "../../ui/kit/index.ts";
  import { FirstLast } from "../listens/index.ts";
  import { explorerPath, pageArtist } from "../paths/index.ts";
  import Ranking from "./Ranking.svelte";
  import type { ExplorerData } from "./load.ts";
  import { albumGroups, artistStatement, periodOptions } from "./model.ts";

  let { data, owner }: { data: ExplorerData; owner: string } = $props();

  const periode = $derived(data.range);
  const { artiste, album, titre } = $derived(data.search);

  const views = $derived(
    (
      [
        ["artistes", m.stat_artists()],
        ["albums", m.stat_albums()],
        ["titres", m.stat_tracks()],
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
    <header class="plain">
      <h1>{m.explore_title()}</h1>
      {@render picker()}
    </header>
    <div class="tabs"><Tabs label={m.explore_views()} tabs={views} /></div>
    {#key `${data.view} ${periode}`}
      <Ranking {owner} view={data.view} {periode} first={data.top} />
    {/key}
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
    <div class="page pad">
      <header class="sleeve-hero">
        <span class="sleeve"><Cover lookup={{ kind: "album", artist: pageArtist(al.credit), album: al.album }} radius="var(--radius-s)" /></span>
        <div class="hero-text">
          <span class="overline num">{m.album_overline({ count: formatCount(al.tracks.length) })}</span>
          <h1>{al.album}</h1>
          <a class="by" href={explorerPath({ periode, artiste: artist })}>
            <span class="tiny"><Cover small round lookup={{ kind: "artist", artist: al.artist }} /></span>{al.artist}
          </a>
          <p class="meta num">{formatPlays(al.listenCount)} · {rangeLabel(periode)}</p>
        </div>
      </header>
      <Section title={m.top_tracks()} aside={picker}>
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
  {:else}
    {@render nothing(name)}
  {/if}
{/snippet}

{#snippet trackStep(name: string)}
  {#if data.track && data.track.listenCount > 0}
    {@const t = data.track}
    {@const peak = t.byMonth.reduce((best, x) => (x.listenCount > (best?.listenCount ?? 0) ? x : best), t.byMonth[0])}
    <div class="page pad">
      <header class="sleeve-hero">
        <span class="sleeve"><Cover lookup={{ kind: "album", artist: pageArtist(t.credit), track: t.track }} radius="var(--radius-s)" /></span>
        <div class="hero-text">
          <span class="overline">{m.field_track()}</span>
          <h1>{t.track}</h1>
          <a class="by" href={explorerPath({ periode, artiste: t.credit })}>
            <span class="tiny"><Cover small round lookup={{ kind: "artist", artist: pageArtist(t.credit) }} /></span>{t.credit}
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
    <div class="pad"><Empty>{m.explore_track_never()} ({name})</Empty></div>
  {/if}
{/snippet}

<style>
  .page {
    display: grid;
    gap: var(--space-section);
  }
  .pad {
    padding: var(--space-5) var(--page-x) 0;
  }
  @media (min-width: 1024px) {
    .pad {
      padding-top: var(--space-7);
    }
  }
  .stack {
    display: grid;
    gap: var(--space-section);
    padding-top: 0;
  }
  .plain {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
  }
  .plain h1 {
    font-size: var(--text-page);
    line-height: 1.15;
    letter-spacing: -0.03em;
  }
  .tabs {
    min-width: 0;
    margin-top: calc(-1 * var(--space-5));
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
  .meta {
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

  /* An artist: the round photo, the name as large as the page allows, then their sentence. */
  .artist-head {
    display: grid;
    gap: var(--space-6);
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
    position: relative;
    display: grid;
    justify-items: start;
    gap: var(--space-2);
    min-width: 0;
  }
  .sleeve-hero {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: var(--space-5) var(--space-6);
  }
  .sleeve {
    width: clamp(140px, 30vw, 240px);
    flex: none;
  }
  .sleeve-hero .hero-text {
    flex: 1 1 260px;
  }
  .sleeve-hero h1 {
    font-size: var(--text-statement);
    line-height: 1.05;
    letter-spacing: -0.03em;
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
