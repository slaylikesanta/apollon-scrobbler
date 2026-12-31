<!--
  A titled block of a page: the title, then on its line the arrows of a row that scrolls (where there is a
  pointer and the row is wider than the page) and the way to the whole list.
-->
<script lang="ts">
  import { Button, IconButton } from "material/svelte";
  import type { Snippet } from "svelte";
  import { m } from "../../paraglide/messages.js";
  import { iconMarkup } from "./icons.ts";
  import LinkButton from "./LinkButton.svelte";

  interface Props {
    title: string;
    href?: string;
    /** The link's text; "Tout voir" by default. */
    more?: string;
    /** The list opens in place instead of leading to a page. */
    onmore?: () => void;
    busy?: boolean;
    /** Shows previous / next arrows for the row that scrolls inside (a CardRow). */
    arrows?: boolean;
    children: Snippet;
  }
  let { title, href, more, onmore, busy = false, arrows = false, children }: Props = $props();

  let section: HTMLElement | undefined = $state();
  /** Whether the row is wider than the page, and whether it can still move back or forward. */
  let overflows = $state(false);
  let atStart = $state(true);
  let atEnd = $state(false);

  $effect(() => {
    const row = arrows ? section?.querySelector<HTMLElement>("[data-row]") : null;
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
    const row = section?.querySelector<HTMLElement>("[data-row]");
    row?.scrollBy({ left: direction * row.clientWidth * 0.9, behavior: "smooth" });
  }
</script>

<section bind:this={section}>
  <header>
    <h2 class="mtrl-title-large">{title}</h2>
    {#if arrows && overflows}
      <span class="arrows">
        <IconButton icon={iconMarkup("back")} ariaLabel={m.nav_back()} disabled={atStart} onclick={() => scroll(-1)} />
        <IconButton icon={iconMarkup("forward")} ariaLabel={m.nav_forward()} disabled={atEnd} onclick={() => scroll(1)} />
      </span>
    {/if}
    {#if href}<LinkButton {href}>{more ?? m.see_all()}</LinkButton>
    {:else if onmore}<Button variant="text" disabled={busy} onclick={onmore}>{more ?? m.see_all()}</Button>{/if}
  </header>
  {@render children()}
</section>

<style>
  section {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    gap: var(--mtrl-space-100);
    min-width: 0;
  }
  header {
    display: flex;
    align-items: center;
    gap: var(--mtrl-space-100);
    min-height: 48px;
  }
  h2 {
    flex: 1;
    min-width: 0;
  }
  .arrows {
    display: none;
  }
  @media (min-width: 840px) and (hover: hover) {
    .arrows {
      display: flex;
    }
  }
</style>
