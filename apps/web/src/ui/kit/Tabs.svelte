<!--
  A row of links to the views of one screen (rankings, years), as plain words: the one shown in ink, the others grey.
  Wider than the page, the row scrolls, with the one shown in sight.
-->
<script lang="ts">
  import type { Tab } from "./items.ts";

  let { label, tabs }: { label: string; tabs: Tab[] } = $props();

  let nav: HTMLElement | undefined = $state();
  const current = $derived(tabs.findIndex((t) => t.current));
  $effect(() => {
    const chip = nav?.children[current];
    if (!nav || !(chip instanceof HTMLElement)) return;
    nav.scrollLeft = chip.offsetLeft - (nav.clientWidth - chip.offsetWidth) / 2;
  });
</script>

<nav bind:this={nav} aria-label={label}>
  {#each tabs as tab (tab.href)}
    <a class="num" href={tab.href} aria-current={tab.current ? "page" : undefined}>{tab.label}</a>
  {/each}
</nav>

<style>
  /* Edge to edge, so chips scroll under the page's margins rather than stop at them. */
  nav {
    position: relative;
    display: flex;
    gap: var(--space-5);
    margin: 0 calc(-1 * var(--page-x));
    padding: 0 var(--page-x);
    overflow-x: auto;
    scrollbar-width: none;
  }
  a {
    flex: none;
    padding: var(--space-1) 0;
    color: var(--faint);
    font-size: var(--text-lead);
    font-weight: 600;
    letter-spacing: -0.01em;
    transition: color 120ms;
  }
  a:hover {
    color: var(--muted);
  }
  a[aria-current="page"] {
    color: var(--ink);
  }
</style>
