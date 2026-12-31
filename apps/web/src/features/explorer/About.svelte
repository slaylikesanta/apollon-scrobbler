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
          <p class="mtrl-body-large" lang={excerpt.lang}>{excerpt.text}</p>
          <a class="link mtrl-body-medium" href={excerpt.url} target="_blank" rel="noopener noreferrer">{m.about_source()}</a>
        </div>
      {/if}
      {#if rows.length > 0}
        <div class="story">
        <dl>
          {#each rows as row (row.label)}
            <div>
              <dt class="mtrl-title-small quiet">{row.label}</dt>
              <dd class="mtrl-body-large">{row.value}</dd>
            </div>
          {/each}
        </dl>
        {#if source}
          <a class="link mtrl-body-medium" href={source.url} target="_blank" rel="noopener noreferrer">{source.name}</a>
        {/if}
        </div>
      {/if}
    </div>
  </Section>
{/if}

<style>
  .about,
  .story,
  dl {
    display: grid;
    gap: var(--mtrl-space-200);
  }
  /* The text and the facts side by side where there is room. */
  .about {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 400px), 1fr));
    align-items: start;
    gap: var(--mtrl-space-300) var(--mtrl-space-600);
  }
  p {
    max-width: 68ch;
    overflow-wrap: anywhere;
  }
  a {
    justify-self: start;
  }
  dl div {
    display: grid;
    grid-template-columns: clamp(110px, 24%, 200px) minmax(0, 1fr);
    gap: var(--mtrl-space-200);
  }
  dd {
    overflow-wrap: anywhere;
  }
</style>
