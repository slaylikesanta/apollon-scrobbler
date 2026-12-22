<!-- Sign-in, first account and OAuth consent: a narrow column on the plain page, the mark centred above. -->
<script lang="ts">
  import { ThemeButton } from "../../features/theme/index.ts";

  let { children } = $props();
</script>

<main>
  <a class="brand" href="/" aria-label="Apollon"><img src="/favicon.svg" alt="" width="40" height="40" /></a>
  <div class="column">{@render children()}</div>
  <div class="theme"><ThemeButton /></div>
</main>

<style>
  main {
    display: grid;
    align-content: start;
    justify-items: center;
    gap: var(--space-6);
    min-height: 100dvh;
    padding: 12vh var(--page-x) var(--space-6);
    background: var(--bg);
  }
  .theme {
    position: absolute;
    top: 13px;
    right: var(--page-x);
  }
  .brand img {
    display: block;
    border-radius: 10px;
  }
  .column {
    display: grid;
    gap: var(--space-5);
    width: min(360px, 100%);
  }
  .column :global(h1) {
    font-size: var(--text-page);
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.15;
    text-align: center;
  }
  .column :global(.lead) {
    color: var(--muted);
    font-size: var(--text-m);
    text-align: center;
  }
  .column :global(form) {
    display: grid;
    gap: var(--space-4);
  }
  .column :global(form [data-slot="button"][type="submit"]) {
    width: 100%;
    height: 48px;
    margin-top: var(--space-2);
    font-size: var(--text-l);
  }
  .column :global(.notice) {
    padding: var(--space-3);
    border-radius: var(--radius-m);
    background: var(--raised);
    font-size: var(--text-m);
  }
  .column :global(.notice.error) {
    background: color-mix(in srgb, var(--danger) 14%, transparent);
  }
  .column :global(.foot) {
    color: var(--muted);
    font-size: var(--text-m);
    text-align: center;
  }
  .column :global(.foot a) {
    color: var(--ink);
    font-weight: 600;
  }
</style>
