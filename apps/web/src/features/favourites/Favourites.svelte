<!--
  The obsession of the moment in one sentence, its sleeve large beside it; the ones before it; then every
  loved track (the next ones load as the end comes near).
-->
<script lang="ts">
  import { api, type Favourite, type ObsessionPeriod } from "../../api/index.ts";
  import { formatDate } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Empty, Icon, type Item, More, Section, Statement, TrackRows } from "../../ui/kit/index.ts";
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
    <div class="opening">
      <span class="kind">{m.favourites_title()}</span>
      <Statement
        tag="h1"
        text={o ? obsessionStatement(o) : canEdit ? m.obsession_none_owner() : m.obsession_none()}
      />
      {#if o && canEdit}
        <button class="quiet" onclick={clearObsession}>{m.obsession_clear()}</button>
      {/if}
    </div>
    {#if o}
      <div class="sleeve">
        <a href={explorerPath({ periode: "all_time", artiste: o.artist, titre: o.track })} tabindex="-1" aria-hidden="true">
          <Cover
            radius="var(--radius-l)"
            mbid={o.mbids.release}
            lookup={{ kind: "album", artist: o.artist, album: o.album, track: o.track }}
          />
        </a>
        <p class="note num">
          {#if o.album}<a href={explorerPath({ periode: "all_time", artiste: o.artist, album: o.album })}>{o.album}</a>{/if}
          {#if o.since}<span>{m.obsession_since({ date: formatDate(o.since) })}</span>{/if}
        </p>
      </div>
    {/if}
  </header>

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
    gap: var(--space-section);
    padding: var(--page-top) var(--page-x) 0;
  }
  /* The opening: the sentence, and beside it the obsession's sleeve with its album and its date. */
  .lead {
    display: grid;
    gap: var(--space-5);
    min-width: 0;
  }
  .opening {
    display: grid;
    justify-items: start;
    align-content: start;
    gap: var(--space-3);
    min-width: 0;
  }
  .kind {
    color: var(--faint);
    font-size: var(--text-s);
  }
  .sleeve {
    display: grid;
    gap: var(--space-3);
    width: min(100%, 248px);
  }
  .sleeve a:hover :global(.cover) {
    opacity: 0.85;
  }
  .note {
    display: grid;
    gap: 2px;
    color: var(--muted);
    font-size: var(--text-m);
  }
  .note a {
    overflow: hidden;
    color: var(--ink);
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .note a:hover {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .note span::first-letter {
    text-transform: uppercase;
  }
  @media (max-width: 899px) {
    .sleeve {
      width: 144px;
    }
  }
  @media (min-width: 900px) {
    .lead {
      grid-template-columns: minmax(0, 1fr) 248px;
      column-gap: var(--space-7);
    }
  }
  .quiet {
    height: 36px;
    margin-top: var(--space-3);
    padding: 0 var(--space-4);
    border: 0;
    border-radius: 999px;
    background: var(--raised);
    color: var(--ink);
    font-size: var(--text-m);
    font-weight: 600;
    transition: background-color 120ms;
  }
  .quiet:hover {
    background: var(--overlay);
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
