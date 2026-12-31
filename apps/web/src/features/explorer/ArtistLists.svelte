<!--
  An artist's tracks and albums over a period: a few tracks, then each kind of release as a row of cards. "Tout voir"
  opens a list in place with all of them, in one request for both. The page mounts it anew for another artist or period.
-->
<script lang="ts">
    import { api, type ArtistPage } from "../../api/index.ts";
  import type { ReleaseTypes } from "../../edge/album-sheet.ts";
  import { formatCount, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { CardRow, CoverGrid, Section, TrackRows } from "../../ui/kit/index.ts";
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
  /** Tracks shown before the whole list is asked for, and cards a wide row holds. */
  const SHORT = 5;

  let all = $state.raw<ArtistPage | null>(null);
  let loading = $state(false);
  let failed = $state(false);
  /** Which lists are shown in full: asking for one loads both, the other stays short until asked. */
  let open = $state({ tracks: false, albums: false });

  const tracks = $derived(open.tracks && all ? all.topTracks : first.topTracks.slice(0, SHORT));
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

{#if tracks.length > 0}
  <Section
    title={m.top_tracks()}
    more={failed ? m.retry() : m.see_all_count({ count: formatCount(first.trackCount) })}
    onmore={first.trackCount > tracks.length && !open.tracks ? () => showAll("tracks") : undefined}
    busy={loading}
  >
      <TrackRows
        ranked
        items={tracks.map((t) => ({
          title: t.track,
          extra: t.album ?? "",
          extraHref: t.album ? explorerPath({ periode, artiste: t.artist, album: t.album }) : undefined,
          detail: formatPlays(t.listenCount),
          href: explorerPath({ periode, artiste: t.artist, titre: t.track }),
          // The sleeve is under the artist whose track it is, not the guest whose page this is.
          lookup: { kind: "album", artist: pageArtist(t.artist), album: t.album, track: t.track },
        }))}
      />
  </Section>
{/if}
{#each albumGroups(albums, first.artist, types) as group (group.kind)}
  {@const items = group.items.map((al) => ({
    title: al.album,
    detail: formatPlays(al.listenCount),
    href: explorerPath({ periode, artiste: al.artist, album: al.album }),
    mbid: al.releaseMbid,
    lookup: { kind: "album" as const, artist: al.artist, album: al.album },
  }))}
  {@const partial = !open.albums && (items.length > SHORT || first.albumCount > albums.length)}
  <Section
    title={group.kind === "albums" ? m.artist_albums() : m.artist_singles()}
    arrows={!open.albums}
    more={failed ? m.retry() : undefined}
    onmore={partial ? () => showAll("albums") : undefined}
    busy={loading}
  >
    {#if open.albums}<CoverGrid {items} />{:else}<CardRow {items} />{/if}
  </Section>
{/each}
