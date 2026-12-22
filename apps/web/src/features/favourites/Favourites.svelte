<!-- The obsession of the moment in large, the ones before it, then every loved track (the next ones load as the end comes near). -->
<script lang="ts">
  import { api, type Favourite, type ObsessionPeriod } from "../../api/index.ts";
  import { formatCount, formatDate } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Empty, Icon, type Item, More, Section, TrackRows } from "../../ui/kit/index.ts";
  import { explorerPath } from "../paths/index.ts";
  import { clearObsession, removeObsessionPeriod, unloveTrack } from "./actions.ts";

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
  /** "Depuis le 5 déc. 2026 · 16 jours": the date and how long it has lasted, in whole days. */
  const sinceLine = (since: number) => {
    const days = Math.max(1, Math.floor((Date.now() / 1000 - since) / 86400));
    return `${m.obsession_since({ date: formatDate(since) })} · ${m.unit_days({ count: formatCount(days) })}`;
  };
</script>

<div class="page">
  <header>
    <h1>{m.favourites_title()}</h1>
    <p>{m.favourites_lead()}</p>
  </header>

  <Section title={m.obsession_now()}>
    {#if o}
      <div class="obsession">
        <a class="art" href={explorerPath({ periode: "all_time", artiste: o.artist, titre: o.track })} tabindex="-1" aria-hidden="true">
          <Cover
            radius="var(--radius-s)"
            mbid={o.mbids.release}
            lookup={{ kind: "album", artist: o.artist, album: o.album, track: o.track }}
          />
        </a>
        <div class="text">
          <a class="title" href={explorerPath({ periode: "all_time", artiste: o.artist, titre: o.track })}>{o.track}</a>
          <p class="by">
            <a href={explorerPath({ periode: "all_time", artiste: o.artist })}>{o.artist}</a>{#if o.album}<span class="sep">·</span><a
                href={explorerPath({ periode: "all_time", artiste: o.artist, album: o.album })}>{o.album}</a
              >{/if}
          </p>
          {#if o.since}<p class="since num">{sinceLine(o.since)}</p>{/if}
        </div>
        {#if canEdit}
          <button class="quiet" onclick={clearObsession}>{m.obsession_clear()}</button>
        {/if}
      </div>
    {:else}
      <Empty>{canEdit ? m.obsession_none_owner() : m.obsession_none()}</Empty>
    {/if}
  </Section>

  {#if earlier.length > 0}
    <Section title={m.obsession_past()}>
      <TrackRows
        items={earlier.map((p) =>
          item(p, `${formatDate(p.since ?? 0)} → ${formatDate(p.until ?? 0)}`),
        )}
      >
        {#snippet trailing(i)}
          {#if canEdit}
            <button class="icon" aria-label={m.obsession_remove()} onclick={() => removeObsessionPeriod(earlier[i]!.id)}>
              <Icon name="close" size={16} />
            </button>
          {/if}
        {/snippet}
      </TrackRows>
    </Section>
  {/if}

  <Section title={`${m.loved_title()} · ${lovedTotal}`}>
    {#if loved.length > 0}
      <TrackRows items={loved.map((f) => item(f, f.lovedAt ? formatDate(f.lovedAt) : undefined))}>
        {#snippet trailing(i)}
          {#if canEdit}
            <button class="icon heart" aria-label={m.unlove()} onclick={() => unloveTrack(loved[i]!)}>
              <Icon name="heart" size={18} filled />
            </button>
          {/if}
        {/snippet}
      </TrackRows>
      {#if !done}<More {loading} {failed} onmore={loadMore} />{/if}
    {:else}
      <Empty>{canEdit ? m.loved_none_owner() : m.loved_none()}</Empty>
    {/if}
  </Section>
</div>

<style>
  .page {
    display: grid;
    gap: var(--space-6);
    padding: var(--space-4) var(--page-x) 0;
  }
  header {
    display: grid;
    gap: var(--space-1);
  }
  h1 {
    font-size: var(--text-page);
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.02em;
  }
  header p {
    color: var(--muted);
  }
  .obsession {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4);
  }
  @media (max-width: 599px) {
    .art {
      width: 88px;
    }
    .text {
      flex-basis: calc(100% - 88px - var(--space-4));
    }
  }
  .art {
    width: 112px;
    flex: none;
  }
  .text {
    display: grid;
    flex: 1;
    gap: var(--space-1);
    min-width: 0;
  }
  .title {
    overflow: hidden;
    font-size: var(--text-section);
    font-weight: 700;
    letter-spacing: -0.02em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .by {
    overflow: hidden;
    color: var(--muted);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .by a:first-child {
    color: var(--ink);
    font-weight: 600;
  }
  .title:hover,
  .by a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .sep {
    margin: 0 6px;
  }
  .since {
    color: var(--muted);
    font-size: var(--text-m);
  }
  .quiet {
    flex: none;
    height: 32px;
    padding: 0 14px;
    font-size: var(--text-m);
    border: 0;
    border-radius: 999px;
    background: var(--raised);
    color: var(--muted);
    font-weight: 600;
  }
  .icon {
    display: flex;
    padding: 6px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--faint);
  }
  .icon:hover {
    background: var(--hover);
    color: var(--ink);
  }
  .icon.heart {
    color: var(--accent);
  }
</style>
