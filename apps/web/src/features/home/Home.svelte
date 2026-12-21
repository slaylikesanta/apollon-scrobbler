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
  // What plays now, else the last listen: the first thing the page says.
  const latest = $derived(
    data.nowPlaying
      ? { track: data.nowPlaying, live: true, at: null }
      : data.listens[0]
        ? { track: data.listens[0], live: false, at: data.listens[0].listenedAt }
        : null,
  );
  const band: Figure[] = $derived(summaryBand(data, periode));
</script>

<div class="page">
  <header class="hero">
    <h1>{m.home_overline()}</h1>
    {#if latest}
      <a class="latest" href={explorerPath({ periode: "all_time", artiste: latest.track.artist, titre: latest.track.track })}>
        <span class="latest-art">
          <Cover small mbid={latest.track.mbids?.release} lookup={{ kind: "album", artist: latest.track.artist, album: latest.track.album, track: latest.track.track }} />
        </span>
        <span class="latest-text">
          <span class={["overline", { live: latest.live }]}>
            {latest.live ? m.now_playing() : m.home_last_played({ when: formatAgo(latest.at ?? 0) })}
          </span>
          <strong>{latest.track.track}</strong>
          <span class="latest-artist">{latest.track.artist}</span>
        </span>
      </a>
    {/if}
  </header>

  <Section title={m.home_summary()}>
    <PeriodPicker
      label={m.period_label()}
      value={periode}
      options={periodOptions()}
      href={(v) => homePath(v as typeof periode)}
    />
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
  .latest {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    justify-self: start;
    max-width: 100%;
    padding: 8px 16px 8px 8px;
    border-radius: var(--radius-l);
    background: var(--chip);
    transition: background-color 120ms;
  }
  .latest:hover {
    background: #2a2a2a;
  }
  .latest-art {
    width: 48px;
    flex: none;
  }
  .latest-text {
    display: grid;
    gap: 1px;
    min-width: 0;
  }
  .latest-text strong {
    overflow: hidden;
    font-size: var(--text-l);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .latest-artist {
    color: var(--muted);
    font-size: var(--text-m);
  }
  .live {
    color: var(--accent);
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
