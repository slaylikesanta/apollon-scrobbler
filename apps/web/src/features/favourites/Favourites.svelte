<!--
  The obsession of the moment in one sentence, then its card; the ones before it; then every
  loved track (the next ones load as the end comes near).
-->
<script lang="ts">
  import { Button, IconButton } from "material/svelte";
  import { api, type Favourite, type ObsessionPeriod } from "../../api/index.ts";
  import { formatDate } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Empty, iconMarkup, type Item, More, PageHead, Section, TrackRows } from "../../ui/kit/index.ts";
  import { explorerPath } from "../paths/index.ts";
  import { clearObsession, removeObsessionPeriod, unloveTrack } from "./actions.ts";
  import { obsessionStatement } from "./model.ts";

  interface Props {
    owner: string;
    obsession: Favourite | null;
    past: ObsessionPeriod[];
    loved: Favourite[];
    lovedTotal: number;
    canEdit: boolean;
  }
  let { owner, obsession, past, loved: first, lovedTotal, canEdit }: Props = $props();

  let more = $state.raw<Favourite[]>([]);
  let loading = $state(false);
  let failed = $state(false);
  let ended = $state(false);
  const loved = $derived([...first, ...more]);
  const done = $derived(ended || loved.length >= lovedTotal);

  // A new first page (a track loved or unloved) starts the list again.
  $effect(() => {
    void first;
    more = [];
    ended = false;
  });

  async function loadMore() {
    if (loading || done) return;
    loading = true;
    failed = false;
    try {
      const page = await api.favourites.loved(owner, { limit: 100, offset: loved.length });
      more = [...more, ...page.items];
      ended = page.items.length === 0;
    } catch {
      failed = true;
    } finally {
      loading = false;
    }
  }

  const item = (f: Favourite, detail?: string): Item => ({
    title: f.track,
    subtitle: f.artist,
    subtitleHref: explorerPath({ periode: "all_time", artiste: f.artist }),
    detail,
    href: explorerPath({ periode: "all_time", artiste: f.artist, titre: f.track }),
    mbid: f.mbids.release,
    lookup: { kind: "album", artist: f.artist, album: f.album, track: f.track },
  });
  const o = $derived(obsession);
  const earlier = $derived(past.filter((p) => p.until !== null));
</script>

<div class="page">
  <header class="lead">
    <PageHead statement={o ? obsessionStatement(o) : canEdit ? m.obsession_none_owner() : m.obsession_none()} />
    {#if o}
      <div class="mtrl-card mtrl-card--filled obsession">
        <a class="sleeve" href={explorerPath({ periode: "all_time", artiste: o.artist, titre: o.track })} tabindex="-1" aria-hidden="true">
          <Cover
            radius="0"
            mbid={o.mbids.release}
            lookup={{ kind: "album", artist: o.artist, album: o.album, track: o.track }}
          />
        </a>
        <div class="text">
          <a class="title" href={explorerPath({ periode: "all_time", artiste: o.artist, titre: o.track })}><span class="mtrl-title-large">{o.track}</span></a>
          <span class="mtrl-body-medium quiet">
            <a href={explorerPath({ periode: "all_time", artiste: o.artist })}>{o.artist}</a>{#if o.album}{" · "}<a href={explorerPath({ periode: "all_time", artiste: o.artist, album: o.album })}>{o.album}</a>{/if}
          </span>
          {#if o.since}<span class="since mtrl-body-medium quiet num">{m.obsession_since({ date: formatDate(o.since) })}</span>{/if}
          {#if canEdit}<div class="clear"><Button variant="text" onclick={clearObsession}>{m.obsession_clear()}</Button></div>{/if}
        </div>
      </div>
    {/if}
  </header>

  {#if earlier.length > 0}
    <Section title={m.obsession_past()}>
      <TrackRows
        items={earlier.map((p) =>
          item(p, `${formatDate(p.since ?? 0)} → ${formatDate(p.until ?? 0)}`),
        )}
        trailing={canEdit ? removePast : undefined}
      />
    </Section>
  {/if}

  <Section title={`${m.loved_title()} · ${lovedTotal}`}>
    {#if loved.length > 0}
      <TrackRows
        items={loved.map((f) => item(f, f.lovedAt ? formatDate(f.lovedAt) : undefined))}
        trailing={canEdit ? unlove : undefined}
      />
      {#if !done}<More {loading} {failed} onmore={loadMore} />{/if}
    {:else}
      <Empty>{canEdit ? m.loved_none_owner() : m.loved_none()}</Empty>
    {/if}
  </Section>
</div>

{#snippet removePast(i: number)}
  <IconButton icon={iconMarkup("close")} ariaLabel={m.obsession_remove()} onclick={() => removeObsessionPeriod(earlier[i]!.id)} />
{/snippet}
{#snippet unlove(i: number)}
  <IconButton icon={iconMarkup("heart", true)} ariaLabel={m.unlove()} onclick={() => unloveTrack(loved[i]!)} />
{/snippet}

<style>
  .lead {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: var(--mtrl-space-200);
  }
  .obsession {
    flex-direction: row;
    align-items: center;
  }
  .sleeve {
    width: clamp(112px, 24vw, 200px);
    flex: none;
  }
  .text {
    display: grid;
    justify-items: start;
    min-width: 0;
    padding: var(--mtrl-space-200);
    overflow-wrap: anywhere;
  }
  .since::first-letter {
    text-transform: uppercase;
  }
  .since {
    display: block;
  }
  /* The text button's own padding is outside the text's edge. */
  .clear {
    margin-left: calc(-1 * var(--mtrl-space-150));
  }
</style>
