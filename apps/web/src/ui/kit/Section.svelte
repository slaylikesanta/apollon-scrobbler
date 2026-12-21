<!--
  A titled block of a page. On a computer: the title, then on the right the arrows of a row that scrolls (only when it is wider
  than the page), a plain "Tout voir" link and any controls given as `aside` (under the title on a phone). On a phone: a grey "TOUT VOIR" pill. An optional overline
  and small round picture go before the title.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../cover/index.ts";
  import type { Lookup } from "../cover/artwork.ts";
  import Icon from "./Icon.svelte";

  interface Props {
    title: string;
    href?: string;
    /** The link's text; "Tout voir" by default. */
    more?: string;
    /** Tiny uppercase line above the title. */
    overline?: string;
    /** A small round picture before the title. */
    avatar?: Lookup;
    /** Shows previous / next arrows for the row that scrolls inside (a Carousel). */
    arrows?: boolean;
    /** Controls on the title's line, on the right (under the title on a phone): filters, pills. */
    aside?: Snippet;
    children: Snippet;
  }
  let { title, href, more, overline, avatar, arrows = false, aside, children }: Props = $props();

  let section: HTMLElement | undefined = $state();
  /** Whether the row is wider than the page, and whether it can still move back or forward. */
  let overflows = $state(false);
  let atStart = $state(true);
  let atEnd = $state(false);

  $effect(() => {
    const row = arrows ? section?.querySelector<HTMLElement>("[data-carousel]") : null;
    if (!row) return;
    const measure = () => {
      overflows = row.scrollWidth > row.clientWidth + 1;
      atStart = row.scrollLeft <= 1;
      atEnd = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    row.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", measure);
    };
  });

  function scroll(direction: 1 | -1) {
    const row = section?.querySelector<HTMLElement>("[data-carousel]");
    row?.scrollBy({ left: direction * row.clientWidth * 0.9, behavior: "smooth" });
  }
</script>

<section bind:this={section}>
  <header>
    {#if avatar}<span class="avatar"><Cover small round lookup={avatar} /></span>{/if}
    <div class="titles">
      {#if overline}<span class="overline">{overline}</span>{/if}
      <h2>{#if href}<a {href}>{title}</a>{:else}{title}{/if}</h2>
    </div>
    {#if arrows && overflows}
      <span class="arrows">
        <button type="button" aria-label={m.nav_back()} disabled={atStart} onclick={() => scroll(-1)}><Icon name="back" size={14} /></button>
        <button type="button" aria-label={m.nav_forward()} disabled={atEnd} onclick={() => scroll(1)}><Icon name="chevron" size={14} /></button>
      </span>
    {/if}
    {#if href}<a class="more" {href}>{more ?? m.see_all()}</a>{/if}
    {#if aside}<div class="aside">{@render aside()}</div>{/if}
  </header>
  {@render children()}
</section>

<style>
  section {
    display: grid;
    gap: 14px;
    min-width: 0;
  }
  header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3);
    min-height: 28px;
  }
  .aside {
    flex-basis: 100%;
    min-width: 0;
  }
  @media (min-width: 1024px) {
    .aside {
      flex-basis: auto;
      max-width: 70%;
    }
    .aside :global(.scroller) {
      margin: 0;
      padding: 0;
    }
  }
  .avatar {
    width: 32px;
    flex: none;
  }
  .titles {
    display: grid;
    flex: 1;
    gap: 2px;
    min-width: 0;
  }
  h2 {
    font-size: var(--text-section);
    font-weight: 700;
    letter-spacing: -0.01em;
    line-height: 1.2;
  }
  h2 a:hover {
    text-decoration: underline;
  }
  .arrows {
    display: none;
  }
  .more {
    flex: none;
    padding: 5px 10px;
    border-radius: 999px;
    background: var(--chip);
    color: var(--muted);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }
  .more:hover {
    color: var(--ink);
  }
  @media (min-width: 1024px) {
    .arrows {
      display: flex;
      gap: 6px;
    }
    .arrows button {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: var(--chip);
      color: var(--muted);
    }
    .arrows button:hover:not(:disabled) {
      background: #2a2a2a;
      color: var(--ink);
    }
    .arrows button:disabled {
      opacity: 0.35;
      cursor: default;
    }
    .more {
      padding: 0 0 0 4px;
      background: none;
      font-size: var(--text-s);
      font-weight: 500;
      letter-spacing: 0;
      text-transform: none;
    }
  }
</style>
