<!--
  A row of links to the views of one screen (rankings, years), as chips: the one shown is white, the others dark grey.
  Wider than the page, the row scrolls, with the chip shown in sight.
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
    gap: var(--space-2);
    margin: 0 calc(-1 * var(--page-x));
    padding: 0 var(--page-x);
    overflow-x: auto;
    scrollbar-width: none;
  }
  a {
    display: inline-flex;
    flex: none;
    align-items: center;
    height: 32px;
    padding: 0 14px;
    border-radius: 999px;
    background: var(--chip);
    font-size: var(--text-m);
    font-weight: 600;
    transition: background-color 120ms;
  }
  a:hover {
    background: var(--chip-hover);
  }
  a[aria-current="page"] {
    background: var(--ink);
    color: var(--on-ink);
  }
  a:focus-visible {
    outline-offset: -2px;
  }
</style>
