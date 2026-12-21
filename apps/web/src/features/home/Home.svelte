<!--
  The home: the period in one line, three plain facts (leading artists, streak, library), what is playing,
  then top artists (round photos) and albums (square covers) in rows that scroll, the top tracks beside
  the last listens, and the way to the year in review.
-->
<script lang="ts">
  import type { TopItem } from "../../api/index.ts";
  import { formatCount, formatDays, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { ActivityCard, Carousel, Empty, type Item, PeriodPicker, Section, TrackTable } from "../../ui/kit/index.ts";
  import { periodOptions } from "../explorer/model.ts";
  import { lovedSet } from "../favourites/index.ts";
  import { ListenList } from "../listens/index.ts";
  import { explorerPath, historyPath, homePath, retrospectivePath } from "../paths/index.ts";
  import type { HomeData } from "./load.ts";
  import { headline, percent, periodPhrase, recap, share } from "./model.ts";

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
  const leaders = $derived(data.artists.slice(0, 2));
  const leaderShare = $derived(share(leaders[0]?.listenCount ?? 0, data.summary.listenCount));
  const longest = $derived(data.streaks.longest?.days ?? 0);
</script>

<div class="page">
  <header class="hero">
    <span class="overline">{m.home_overline()}</span>
    {#if empty}
      <h1>{m.period_empty()}</h1>
    {:else}
      <h1><span class="num">{headline(data.summary)}</span> <span class="when">{periodPhrase(periode)}</span></h1>
      <p class="recap num">{recap(data.summary)}</p>
    {/if}
    <PeriodPicker
      label={m.period_label()}
      value={periode}
      options={periodOptions()}
      href={(v) => homePath(v as typeof periode)}
    />
  </header>

  {#if !empty}
    <div class="facts">
      {#if leaders[0]}
        <ActivityCard
          overline={m.home_fact_artists()}
          photos={leaders.map((a) => ({ kind: "artist", artist: a.artist }))}
          share={leaderShare}
          note={m.home_fact_share({ share: percent(leaderShare), artist: leaders[0].artist })}
          href={explorerPath({ periode, artiste: leaders[0].artist })}
        >
          {leaders.length > 1
            ? m.home_fact_leaders({ first: leaders[0].artist, second: leaders[1]!.artist })
            : m.home_fact_leader({ first: leaders[0].artist })}
        </ActivityCard>
      {/if}
      <ActivityCard
        overline={m.home_fact_streak()}
        share={longest > 0 ? data.streaks.current.days / longest : undefined}
        note={longest > 0 ? m.home_fact_record({ days: formatDays(longest) }) : undefined}
      >
        {data.streaks.current.days > 0
          ? m.home_fact_streak_days({ days: formatDays(data.streaks.current.days) })
          : m.home_fact_no_streak()}
      </ActivityCard>
    </div>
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
    gap: var(--space-2);
  }
  h1 {
    font-size: clamp(28px, 3.4vw, 40px);
    font-weight: 700;
    line-height: 1.1;
    letter-spacing: -0.03em;
  }
  .when {
    color: var(--muted);
  }
  .recap {
    margin-bottom: var(--space-4);
    color: var(--muted);
    font-size: var(--text-m);
  }
  .facts {
    display: grid;
    gap: var(--space-3);
  }
  @media (min-width: 768px) {
    .facts {
      grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    }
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
    font-size: 13px;
  }
  .playing-text strong {
    font-size: 15px;
  }
  .playing-text span:last-child {
    color: var(--muted);
  }
  .live {
    color: var(--accent);
  }
  .retro-lead {
    color: var(--muted);
    font-size: 13px;
  }
</style>
