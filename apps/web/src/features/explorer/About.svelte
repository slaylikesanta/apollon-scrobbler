<!-- What the catalogues say: a few lines from Wikipedia with their source, then facts by name. Empty, nothing shows. -->
<script lang="ts">
  import type { Story } from "../../edge/wikipedia.ts";
  import { m } from "../../paraglide/messages.js";
  import { Section } from "../../ui/kit/index.ts";
  import { type Row, storyFor } from "./about.ts";

  interface Props {
    title: string;
    story?: Story | null;
    rows?: Row[];
    /** Where the rows come from, when they must say it. */
    source?: { name: string; url: string } | null;
  }
  let { title, story = null, rows = [], source = null }: Props = $props();
  const excerpt = $derived(storyFor(story));
</script>

{#if excerpt || rows.length > 0}
  <Section {title}>
    <div class="about">
      {#if excerpt}
        <div class="story">
          <p lang={excerpt.lang}>{excerpt.text}</p>
          <a href={excerpt.url} target="_blank" rel="noopener noreferrer">{m.about_source()}</a>
        </div>
      {/if}
      {#if rows.length > 0}
        <dl>
          {#each rows as row (row.label)}
            <div>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          {/each}
        </dl>
        {#if source}
          <a href={source.url} target="_blank" rel="noopener noreferrer">{source.name}</a>
        {/if}
      {/if}
    </div>
  </Section>
{/if}

<style>
  .about {
    display: grid;
    gap: var(--space-6);
  }
  p {
    max-width: 68ch;
    margin: 0 0 var(--space-3);
    font-size: var(--text-lead);
    line-height: 1.55;
    overflow-wrap: anywhere;
  }
  a {
    justify-self: start;
    color: var(--muted);
    font-size: var(--text-s);
    text-decoration: underline;
  }
  a:hover {
    color: var(--ink);
  }
  dl {
    margin: 0;
  }
  dl div {
    display: grid;
    grid-template-columns: clamp(110px, 24%, 200px) minmax(0, 1fr);
    gap: var(--space-4);
    padding: var(--space-3) 0;
    border-top: 1px solid var(--line);
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    overflow-wrap: anywhere;
  }
</style>
