<!--
  The home: the period, one band of three figures (listening time, leading artist, streak), what is playing,
  then top artists (round photos) and albums (square covers) in rows that scroll, the top tracks beside
  the last listens, and the way to the year in review.
-->
<script lang="ts">
  import type { TopItem } from "../../api/index.ts";
  import { formatCount, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Carousel, Empty, type Figure, Figures, type Item, PeriodPicker, Section, TrackTable } from "../../ui/kit/index.ts";
  import { periodOptions } from "../explorer/model.ts";
  import { lovedSet } from "../favourites/index.ts";
  import { ListenList } from "../listens/index.ts";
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
  const nowPlaying = $derived(data.nowPlaying);
  const band: Figure[] = $derived(summaryBand(data, periode));
</script>

<div class="page">
  <header class="hero">
    <h1>{m.home_overline()}</h1>
    <PeriodPicker
      label={m.period_label()}
      value={periode}
      options={periodOptions()}
      href={(v) => homePath(v as typeof periode)}
    />
  </header>

  {#if empty}
    <Empty>{m.period_empty()}</Empty>
  {:else}
    <Figures figures={band} />
  {/if}

  {#if nowPlaying}
    <a class="playing" href={explorerPath({ periode: "all_time", artiste: nowPlaying.artist, titre: nowPlaying.track })}>
      <span class="playing-art">
        <Cover small mbid={nowPlaying.mbids?.release} lookup={{ kind: "album", artist: nowPlaying.artist, album: nowPlaying.album, track: nowPlaying.track }} />
      </span>
      <span class="playing-text">
        <span class="overline live">{m.now_playing()}</span>
        <strong>{nowPlaying.track}</strong>
        <span>{nowPlaying.artist}</span>
      </span>
    </a>
  {/if}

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

  <Section title={m.home_retro({ year })} overline={m.nav_retro()} href={retrospectivePath()} more={m.home_retro_open()}>
    <p class="retro-lead">{m.home_retro_lead()}</p>
  </Section>
</div>

<style>
  .page {
    display: grid;
    gap: 40px;
    padding: var(--space-3) var(--page-x) 0;
  }
  @media (min-width: 1024px) {
    .page {
      gap: 48px;
      padding-top: var(--space-5);
    }
  }
  .hero {
    display: grid;
    justify-items: start;
    gap: var(--space-4);
  }
  h1 {
    font-size: var(--text-page);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }
  .playing {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .playing-art {
    width: 48px;
    flex: none;
  }
  .playing-text {
    display: grid;
    min-width: 0;
    font-size: var(--text-m);
  }
  .playing-text strong {
    font-size: var(--text-lead);
  }
  .playing-text span:last-child {
    color: var(--muted);
  }
  .live {
    color: var(--accent);
  }
  .retro-lead {
    color: var(--muted);
    font-size: var(--text-m);
  }
</style>
