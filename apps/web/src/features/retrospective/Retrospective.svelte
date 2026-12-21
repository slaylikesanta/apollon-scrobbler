<!--
  The year in review, from one request: the year and its sentence on a bright card, the figures, top artists
  as picture cards, top albums as sleeves, top tracks, month by month, hours and weekdays, discoveries, records.
-->
<script lang="ts">
  import type { Wrapped } from "../../api/index.ts";
  import {
    formatCount,
    formatDate,
    formatDayStringWithYear,
    formatDays,
    formatDuration, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import {
    Bars,
    Empty,
    Figures,
    type Item,
    PeriodPicker,
    Carousel,
    Section,
    TrackRows,
    TrackTable,
  } from "../../ui/kit/index.ts";
  import { explorerPath, retrospectivePath } from "../paths/index.ts";
  import {
    keyStats,
    minutesOrPlays,
    monthLabel,
    monthShort,
    peakMonths,
    weekdayNames,
    yearAmount,
    yearChoices,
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

  const peak = $derived(Math.max(...w.months.map((x) => x.listenCount)));
  const monthBars = $derived(
    w.months.map((x) => ({
      label: monthShort(x.month).slice(0, 1),
      value: x.listenCount,
      title: `${monthLabel(x.month)} · ${formatPlays(x.listenCount)}`,
      highlight: x.listenCount === peak && peak > 0,
    })),
  );
  const hourPeak = $derived(Math.max(...w.hours));
  const hourBars = $derived(
    w.hours.map((n, h) => ({
      label: String(h),
      value: n,
      title: m.retro_hour_range({ from: h, to: (h + 1) % 24, count: formatCount(n) }),
      highlight: n === hourPeak && n > 0,
    })),
  );
  const dayNames = weekdayNames();
  const dayPeak = $derived(Math.max(...w.weekdays));
  const dayBars = $derived(
    w.weekdays.map((n, i) => ({
      label: dayNames[i] ?? "",
      value: n,
      title: `${dayNames[i]} · ${formatPlays(n)}`,
      highlight: n === dayPeak && n > 0,
    })),
  );

  const records = $derived(
    [
      w.busiestDay && {
        label: m.retro_busiest_day(),
        value: formatDayStringWithYear(w.busiestDay.date),
        detail: formatPlays(w.busiestDay.listenCount),
      },
      w.busiestMonth && {
        label: m.retro_busiest_month(),
        value: monthLabel(w.busiestMonth.month),
        detail: formatPlays(w.busiestMonth.listenCount),
      },
      w.favouriteHour && {
        label: m.retro_favourite_hour(),
        value: `${w.favouriteHour.hour} h`,
        detail: formatPlays(w.favouriteHour.listenCount),
      },
      w.longestStreak && {
        label: m.retro_longest_streak(),
        value: formatDays(w.longestStreak.days),
        detail: `${formatDayStringWithYear(w.longestStreak.from)} → ${formatDayStringWithYear(w.longestStreak.to)}`,
      },
      w.longestSession && {
        label: m.retro_longest_session(),
        value: formatDuration(w.longestSession.endedAt - w.longestSession.startedAt),
        detail: formatPlays(w.longestSession.listenCount),
      },
      w.sessionCount > 0 && {
        label: m.retro_sessions(),
        value: formatCount(w.sessionCount),
        detail: m.retro_new_artists() + " : " + formatCount(w.newArtists),
      },
    ].filter((r) => r !== false && r !== null && r !== undefined),
  );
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
      <span class="overline">{m.nav_retro()} {w.year}</span>
      {#if w.listenCount > 0}
        <h1 class="num">{yearAmount(w)}</h1>
        {#if top}
          <p class="meta">
            {m.retro_headline({ artist: top.artist, count: formatCount(top.listenCount) })}
            {#if peakMonths(w).length > 0}<br />{m.retro_peaks({ months: peakMonths(w).join(", ") })}{/if}
          </p>
        {/if}
        {#if current}
          <div class="actions">
            <a class="pill light" href={explorerPath({ periode: "this_year" })}>{m.retro_explore()}</a>
            {#if top}<a class="pill dark" href={explorerPath({ periode, artiste: top.artist })}>{top.artist}</a>{/if}
          </div>
        {/if}
      {:else}
        <h1>{m.retro_empty({ year: w.year })}</h1>
      {/if}
    </div>
  </header>

  <PeriodPicker
    label={m.retro_years()}
    value={String(w.year)}
    options={years}
    href={(y) => retrospectivePath(Number(y) === thisYear ? undefined : Number(y))}
  />

  {#if w.listenCount > 0}
    <Section title={m.retro_figures()}>
      <Figures figures={keyStats(w)} />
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

    <Section title={m.retro_months()}>
      <div class="panel">
        <Bars bars={monthBars} height={160} />
      </div>
      <ol class="months">
        {#each w.months as month (month.month)}
          <li class={{ quiet: month.listenCount === 0 }}>
            <span class="month-name">{monthLabel(month.month)}</span>
            {#if month.topArtist}
              <a href={explorerPath({ periode, artiste: month.topArtist.artist })}>
                <span class="month-art"><Cover small round lookup={{ kind: "artist", artist: month.topArtist.artist }} /></span>
                <span class="month-text">
                  <strong>{month.topArtist.artist}</strong>
                  <span class="num">{formatPlays(month.listenCount)}</span>
                </span>
              </a>
            {:else}
              <span class="month-text"><span>—</span></span>
            {/if}
          </li>
        {/each}
      </ol>
    </Section>

    <div class="habits">
      <Section title={m.retro_hours()}>
        <div class="panel"><Bars bars={hourBars} height={120} labelEvery={6} /></div>
      </Section>
      <Section title={m.retro_weekdays()}>
        <div class="panel"><Bars bars={dayBars} height={120} /></div>
      </Section>
    </div>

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

    {#if records.length > 0}
      <Section title={m.retro_records()}>
        <ul class="records">
          {#each records as r (r.label)}
            <li>
              <span class="label">{r.label}</span>
              <strong class="num">{r.value}</strong>
              <span class="detail num">{r.detail}</span>
            </li>
          {/each}
        </ul>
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
    font-size: clamp(36px, 4.6vw, 60px);
    font-weight: 700;
    line-height: 1;
    letter-spacing: -0.035em;
  }
  .meta {
    color: rgb(255 255 255 / 75%);
    font-size: var(--text-m);
    line-height: 1.5;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-2);
  }
  .pill {
    display: inline-flex;
    align-items: center;
    height: 36px;
    padding: 0 18px;
    border-radius: 999px;
    font-size: var(--text-m);
    font-weight: 600;
  }
  .light {
    background: var(--ink);
    color: #000;
  }
  .dark {
    background: var(--chip);
  }
  .pill:hover {
    opacity: 0.85;
  }
  .panel {
    padding: var(--space-4);
    border-radius: var(--radius-m);
    background: var(--raised);
  }
  .months {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .months li {
    display: grid;
    gap: 6px;
    padding: var(--space-3);
    border-radius: var(--radius-m);
    background: var(--raised);
  }
  .months li.quiet {
    opacity: 0.5;
  }
  .month-name {
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--muted);
  }
  .months a {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr);
    align-items: center;
    gap: var(--space-3);
  }
  .month-art {
    width: 40px;
  }
  .month-text {
    display: grid;
    min-width: 0;
  }
  .month-text strong {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .month-text span {
    font-size: 13px;
    color: var(--muted);
  }
  .months a:hover strong {
    text-decoration: underline;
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

  .records {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
    gap: 0 var(--space-5);
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .records li {
    display: grid;
    gap: 2px;
    padding: var(--space-3) 0;
    border-top: 1px solid var(--line);
  }
  .records .label {
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .records strong {
    font-size: 20px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .records .detail {
    font-size: 13px;
    color: var(--faint);
  }
</style>
