<!--
  An artist's tracks and albums over a period: the most played come with the page; a button under each list
  brings all of them, in one request for both. The page mounts it anew for another artist or period.
-->
<script lang="ts">
  import { api, type ArtistPage } from "../../api/index.ts";
  import type { ReleaseTypes } from "../../edge/album-sheet.ts";
  import { formatCount, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { CoverGrid, Section, TrackTable } from "../../ui/kit/index.ts";
  import { explorerPath, pageArtist } from "../paths/index.ts";
  import { albumGroups, type ExplorerPeriod } from "./model.ts";

  interface Props {
    owner: string;
    first: ArtistPage;
    periode: ExplorerPeriod;
    /** The type of each of the artist's releases. */
    types: ReleaseTypes;
  }
  let { owner, first, periode, types }: Props = $props();

  /** The most the API gives of each list. */
  const ALL = 1000;

  let all = $state.raw<ArtistPage | null>(null);
  let loading = $state(false);
  let failed = $state(false);
  /** Which lists are shown in full: asking for one loads both, the other stays short until asked. */
  let open = $state({ tracks: false, albums: false });

  const tracks = $derived(open.tracks && all ? all.topTracks : first.topTracks);
  const albums = $derived(open.albums && all ? all.albums : first.albums);

  async function showAll(list: "tracks" | "albums") {
    if (loading) return;
    loading = true;
    failed = false;
    try {
      all ??= await api.library.artist(owner, first.artist, { range: periode, limit: ALL });
      open[list] = true;
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }
</script>

{#snippet more(list: "tracks" | "albums", label: string)}
  <button type="button" class="more" onclick={() => showAll(list)} disabled={loading}>
    {loading ? m.loading() : failed ? m.retry() : label}
  </button>
{/snippet}

{#if tracks.length > 0}
  <Section title={m.top_tracks()}>
    <div class="list">
      <TrackTable
        title={m.col_title()}
        extra={m.col_album()}
        value={m.col_listens()}
        items={tracks.map((t) => ({
          title: t.track,
          extra: t.album ?? "",
          extraHref: t.album ? explorerPath({ periode, artiste: t.artist, album: t.album }) : undefined,
          detail: formatCount(t.listenCount),
          href: explorerPath({ periode, artiste: t.artist, titre: t.track }),
          // The sleeve is under the artist whose track it is, not the guest whose page this is.
          lookup: { kind: "album", artist: pageArtist(t.artist), album: t.album, track: t.track },
        }))}
      />
      {#if first.trackCount > tracks.length && !open.tracks}
        {@render more("tracks", m.artist_all_tracks({ count: formatCount(first.trackCount) }))}
      {/if}
    </div>
  </Section>
{/if}
{#each albumGroups(albums, first.artist, types) as group (group.kind)}
  <Section title={group.kind === "albums" ? m.artist_albums() : m.artist_singles()}>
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
{#if first.albumCount > albums.length && !open.albums}
  {@render more("albums", m.artist_all_albums({ count: formatCount(first.albumCount) }))}
{/if}

<style>
  .list {
    display: grid;
    gap: var(--space-5);
  }
  .more {
    justify-self: center;
    padding: 10px 20px;
    border: 0;
    border-radius: 999px;
    background: var(--raised);
    font-weight: 600;
  }
  .more:hover {
    background: var(--hover);
  }
</style>
