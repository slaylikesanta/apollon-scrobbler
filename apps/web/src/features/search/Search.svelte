<!-- Search the library (the API matches within the all-time tops): artists, albums, tracks. -->
<script lang="ts">
  import type { SearchResults } from "../../api/index.ts";
  import { formatCount, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Carousel, Empty, Section, TrackTable } from "../../ui/kit/index.ts";
  import { explorerPath } from "../paths/index.ts";
  import { byListens } from "./model.ts";
  import SearchField from "../shell/SearchField.svelte";

  let { q, results }: { q: string; results: SearchResults | null } = $props();

    const none = $derived(
    results !== null &&
      results.artists.length + results.albums.length + results.tracks.length === 0,
  );
</script>

<div class="page">
  <header>
    <h1>{m.search_title()}</h1>
    <div class="field"><SearchField autofocus={!q} /></div>
  </header>

  {#if !q}
    <p class="lead">{m.search_lead()}</p>
  {:else if none}
    <Empty>{m.search_none({ query: q })}</Empty>
  {:else if results}
    {#if results.artists.length > 0}
      <Section title={m.stat_artists()}>
        <Carousel
          round
          items={results.artists.map((a) => ({
            title: a.artist,
            detail: formatPlays(a.listenCount),
            href: explorerPath({ periode: "all_time", artiste: a.artist }),
            lookup: { kind: "artist", artist: a.artist },
          }))}
        />
      </Section>
    {/if}
    {#if results.albums.length > 0}
      <Section title={m.stat_albums()}>
        <Carousel
          items={byListens(results.albums, q, (a) => a.album).map((a) => ({
            title: a.album,
            subtitle: a.artist,
            subtitleHref: explorerPath({ periode: "all_time", artiste: a.artist }),
            detail: formatPlays(a.listenCount),
            href: explorerPath({ periode: "all_time", artiste: a.artist, album: a.album }),
            mbid: a.mbids.release,
            lookup: { kind: "album", artist: a.artist, album: a.album },
          }))}
        />
      </Section>
    {/if}
    {#if results.tracks.length > 0}
      <Section title={m.stat_tracks()}>
        <TrackTable
          title={m.col_title()}
          extra={m.col_album()}
          value={m.col_listens()}
          items={byListens(results.tracks, q, (t) => t.track).map((t) => ({
            title: t.track,
            subtitle: t.artist,
            subtitleHref: explorerPath({ periode: "all_time", artiste: t.artist }),
            extra: t.album ?? "",
            extraHref: t.album ? explorerPath({ periode: "all_time", artiste: t.artist, album: t.album }) : undefined,
            detail: formatCount(t.listenCount),
            href: explorerPath({ periode: "all_time", artiste: t.artist, titre: t.track }),
            mbid: t.mbids.release,
            lookup: { kind: "album", artist: t.artist, album: t.album, track: t.track },
          }))}
        />
      </Section>
    {/if}
  {/if}
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-6);
    padding: var(--space-4) var(--page-x) 0;
  }
  header {
    display: grid;
    gap: var(--space-4);
  }
  h1 {
    font-size: var(--text-page);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }
  @media (min-width: 1024px) {
    /* The sidebar has its own field there. */
    .field {
      display: none;
    }
  }
  .lead {
    color: var(--muted);
  }
</style>
