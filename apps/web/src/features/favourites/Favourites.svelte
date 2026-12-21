<!-- The obsession of the moment in large, the ones before it, then every loved track. -->
<script lang="ts">
  import type { Favourite, ObsessionPeriod } from "../../api/index.ts";
  import { formatDate } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Empty, Icon, type Item, Section, TrackRows } from "../../ui/kit/index.ts";
  import { explorerPath } from "../paths/index.ts";
  import { clearObsession, removeObsessionPeriod, unloveTrack } from "./actions.ts";

  interface Props {
    obsession: Favourite | null;
    past: ObsessionPeriod[];
    loved: Favourite[];
    lovedTotal: number;
    canEdit: boolean;
  }
  let { obsession, past, loved, lovedTotal, canEdit }: Props = $props();

  const item = (f: Favourite, detail?: string): Item => ({
    title: f.track,
    subtitle: f.artist,
    subtitleHref: explorerPath({ periode: "all_time", artiste: f.artist }),
    detail,
    href: explorerPath({ periode: "all_time", artiste: f.artist, titre: f.track }),
    mbid: f.mbids.release,
    lookup: { kind: "album", artist: f.artist, album: f.album, track: f.track },
  });
  const earlier = $derived(past.filter((p) => p.until !== null));
</script>

<div class="page">
  <header>
    <h1>{m.favourites_title()}</h1>
    <p>{m.favourites_lead()}</p>
  </header>

  {#if obsession}
    <a class="obsession" href={explorerPath({ periode: "all_time", artiste: obsession.artist, titre: obsession.track })}>
      <span class="art">
        <Cover
          radius="var(--radius-m)"
          mbid={obsession.mbids.release}
          lookup={{ kind: "album", artist: obsession.artist, album: obsession.album, track: obsession.track }}
        />
      </span>
      <span class="text">
        <span class="eyebrow">{m.obsession_now()}</span>
        <strong>{obsession.track}</strong>
        <span>{obsession.artist}</span>
        {#if obsession.since}<span class="since">{m.obsession_since({ date: formatDate(obsession.since) })}</span>{/if}
      </span>
    </a>
    {#if canEdit}
      <button class="quiet" onclick={clearObsession}>{m.obsession_clear()}</button>
    {/if}
  {:else}
    <Empty>{canEdit ? m.obsession_none_owner() : m.obsession_none()}</Empty>
  {/if}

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
    align-items: flex-end;
    gap: var(--space-5);
    padding: var(--space-4);
    border-radius: var(--radius-m);
    background: var(--raised);
  }
  .art {
    width: clamp(120px, 30vw, 180px);
  }
  .text {
    display: grid;
    flex: 1 1 220px;
    gap: 2px;
    min-width: 0;
  }
  .eyebrow {
    color: var(--muted);
    font-size: var(--text-s);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
  }
  .text strong {
    font-size: var(--text-display);
    font-weight: 800;
    line-height: 1.05;
    letter-spacing: -0.035em;
  }
  .text span {
    color: var(--muted);
  }
  .since {
    font-size: var(--text-m);
  }
  .quiet {
    justify-self: start;
    margin-top: calc(-1 * var(--space-4));
    padding: 8px 16px;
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
