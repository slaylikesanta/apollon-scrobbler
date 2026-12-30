<!--
  Where a period's listens come from: a sentence, the platforms with their share, the same platforms year by
  year as one bar per year (each platform keeps its tone), then what sent the listens. Under each platform, its
  most listened artists.
-->
<script lang="ts">
  import type { Sources } from "../../api/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Empty, Section, Statement } from "../../ui/kit/index.ts";
  import type { ExplorerPeriod } from "./model.ts";
  import { clientRows, platformRows, type SourceRow, sourcesStatement, yearRows } from "./sources.ts";

  let { sources, periode }: { sources: Sources; periode: ExplorerPeriod } = $props();

  const platforms = $derived(platformRows(sources, periode));
  const years = $derived(yearRows(sources));
  const clients = $derived(clientRows(sources));
</script>

{#snippet rows(list: SourceRow[])}
  <ol class="rows">
    {#each list as row (row.name)}
      <li>
        <span class="name">
          {#if row.tone !== undefined}<span class="dot tone-{row.tone}"></span>{/if}
          <span class="mtrl-title-medium mtrl-truncate">{row.name}</span>
        </span>
        <span class="track"><span class="fill tone-{row.tone ?? 0}" style:width={row.bar}></span></span>
        <span class="count mtrl-body-medium quiet num">{row.count}</span>
        <span class="share mtrl-label-large num">{row.share}</span>
        {#if row.artists?.length}
          <span class="artists mtrl-body-medium quiet">
            {#each row.artists as artist, i (artist.name)}{i > 0 ? ", " : ""}<a href={artist.href} title={artist.detail}>{artist.name}</a>{/each}
          </span>
        {/if}
      </li>
    {/each}
  </ol>
{/snippet}

{#if sources.total === 0}
  <Empty>{m.period_empty()}</Empty>
{:else}
  <div class="sources">
    <Statement text={sourcesStatement(sources)} />
    <Section title={m.sources_platforms()}>
      {@render rows(platforms)}
    </Section>
    {#if years.length > 1}
      <Section title={m.sources_years()}>
        <ol class="years">
          {#each years as y (y.year)}
            <li>
              <span class="mtrl-label-large num">{y.year}</span>
              <span class="split">
                {#each y.parts as part (part.name)}
                  <span class="part tone-{part.tone}" style:flex-grow={part.weight} title={part.detail}></span>
                {/each}
              </span>
              <span class="lead mtrl-body-medium quiet num">{y.lead}</span>
            </li>
          {/each}
        </ol>
      </Section>
    {/if}
    <Section title={m.sources_clients()}>
      {@render rows(clients)}
    </Section>
  </div>
{/if}

<style>
  .sources {
    display: grid;
    gap: var(--section-gap);
  }
  .rows,
  .years {
    display: grid;
    gap: var(--mtrl-space-200);
  }
  .rows li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 56px;
    align-items: center;
    gap: var(--mtrl-space-50) var(--mtrl-space-200);
  }
  .artists {
    grid-column: 1 / -1;
  }
  .track {
    display: none;
  }
  @media (min-width: 840px) {
    .rows li {
      grid-template-columns: minmax(0, 220px) minmax(0, 1fr) 80px 56px;
    }
    .track {
      display: block;
    }
  }
  .fill {
    display: block;
    min-width: 2px;
    height: 8px;
    border-radius: var(--mtrl-sys-shape-corner-full);
  }
  .name {
    display: flex;
    align-items: center;
    gap: var(--mtrl-space-150);
    min-width: 0;
  }
  .dot {
    flex: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
  }
  .count,
  .share {
    text-align: right;
  }

  .years li {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr);
    align-items: center;
    gap: var(--mtrl-space-50) var(--mtrl-space-200);
  }
  .split {
    display: flex;
    gap: 2px;
    height: 16px;
    overflow: hidden;
    border-radius: var(--mtrl-sys-shape-corner-extra-small);
  }
  .part {
    flex: 1 0 2px;
    min-width: 2px;
  }
  .lead {
    grid-column: 2;
  }
  @media (min-width: 840px) {
    .years li {
      grid-template-columns: 44px minmax(0, 1fr) 200px;
    }
    .lead {
      grid-column: auto;
      text-align: right;
    }
  }

  /* A platform keeps its colour everywhere on the screen, one of the theme's roles. */
  .tone-0 {
    background: var(--mtrl-sys-color-primary);
  }
  .tone-1 {
    background: var(--mtrl-sys-color-tertiary);
  }
  .tone-2 {
    background: var(--mtrl-sys-color-secondary);
  }
  .tone-3 {
    background: var(--mtrl-sys-color-inverse-primary);
  }
  .tone-4 {
    background: var(--mtrl-sys-color-outline-variant);
  }
  /* The rest, and listens that name no platform: an outline, so it never reads as a platform. */
  .tone-5 {
    box-shadow: inset 0 0 0 1px var(--mtrl-sys-color-outline);
  }
</style>
