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
          <span class="label">{row.name}</span>
        </span>
        <span class="track"><span class="fill" style:width={row.bar}></span></span>
        <span class="count num">{row.count}</span>
        <span class="share num">{row.share}</span>
        {#if row.artists?.length}
          <span class="artists">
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
              <span class="year num">{y.year}</span>
              <span class="split">
                {#each y.parts as part (part.name)}
                  <span class="part tone-{part.tone}" style:flex-grow={part.weight} title={part.detail}></span>
                {/each}
              </span>
              <span class="lead num">{y.lead}</span>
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
    gap: var(--space-section);
  }
  ol {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .rows li {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto 56px;
    align-items: center;
    gap: var(--space-4);
    min-height: 48px;
    padding: var(--space-2) 0;
    border-bottom: 1px solid var(--line);
  }
  .artists {
    grid-column: 1 / -1;
    margin-top: calc(-1 * var(--space-2));
    color: var(--muted);
    font-size: var(--text-s);
    line-height: 1.5;
  }
  .artists a:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .track {
    display: none;
  }
  @media (min-width: 700px) {
    .rows li {
      grid-template-columns: minmax(0, 220px) minmax(0, 1fr) 80px 56px;
    }
    .track {
      display: block;
      height: 2px;
    }
    .fill {
      display: block;
      height: 100%;
      background: var(--line-strong);
    }
  }
  .name {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    min-width: 0;
  }
  .label {
    overflow: hidden;
    font-size: var(--text-l);
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .dot {
    flex: none;
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }
  .count,
  .lead {
    color: var(--muted);
    font-size: var(--text-m);
    text-align: right;
    white-space: nowrap;
  }
  .share {
    font-size: var(--text-m);
    font-weight: 600;
    text-align: right;
  }

  .years {
    gap: var(--space-3);
  }
  .years li {
    display: grid;
    grid-template-columns: 44px minmax(0, 1fr);
    align-items: center;
    gap: var(--space-1) var(--space-4);
  }
  .year {
    font-size: var(--text-m);
    font-weight: 600;
  }
  .split {
    display: flex;
    gap: 2px;
    height: 12px;
    overflow: hidden;
    border-radius: var(--radius-s);
  }
  .part {
    flex: 1 0 2px;
    min-width: 2px;
  }
  .lead {
    grid-column: 2;
    text-align: left;
    font-size: var(--text-s);
  }
  @media (min-width: 700px) {
    .years li {
      grid-template-columns: 44px minmax(0, 1fr) 200px;
    }
    .lead {
      grid-column: auto;
      text-align: right;
    }
  }

  /* A platform keeps its tone everywhere on the screen: the first is the accent, the next ones fade. */
  .tone-0 {
    background: var(--accent);
  }
  .tone-1 {
    background: var(--ink);
  }
  .tone-2 {
    background: var(--muted);
  }
  .tone-3 {
    background: var(--faint);
  }
  .tone-4 {
    background: var(--tone-low);
  }
  /* The rest, and listens that name no platform: an outline, so it never reads as a platform. */
  .tone-5 {
    box-shadow: inset 0 0 0 1px var(--line-strong);
  }
</style>
