<!--
  Sign-in, first account and OAuth consent: the name at the top as on every page, then one narrow column,
  its title large and its words aligned left like the sentences the other screens open with.
-->
<script lang="ts">
  let { children } = $props();
</script>

<div class="frame">
  <header><a class="brand" href="/">Apollon</a></header>
  <main>
    <div class="column">{@render children()}</div>
  </main>
</div>

<style>
  .frame {
    display: grid;
    grid-template-rows: auto 1fr;
    min-height: 100dvh;
    background: var(--bg);
  }
  header {
    display: flex;
    align-items: center;
    height: var(--topbar);
    padding: 0 var(--page-x);
  }
  .brand {
    font-size: var(--text-figure);
    font-weight: 800;
    letter-spacing: -0.04em;
  }
  main {
    display: grid;
    align-content: start;
    justify-items: center;
    padding: clamp(var(--space-5), 9vh, 96px) var(--page-x) var(--space-7);
  }
  .column {
    display: grid;
    gap: var(--space-5);
    width: min(440px, 100%);
  }
  .column :global(h1) {
    font-size: var(--text-statement);
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.08;
    text-wrap: balance;
  }
  .column :global(.lead) {
    color: var(--muted);
    font-size: var(--text-lead);
    text-wrap: pretty;
  }
  .column :global(form) {
    display: grid;
    gap: var(--space-4);
    padding-top: var(--space-2);
  }
  .column :global([data-slot="input"]) {
    height: 48px;
  }
  .column :global(form [data-slot="button"][type="submit"]) {
    width: 100%;
    height: 48px;
    margin-top: var(--space-2);
    font-size: var(--text-l);
  }
  .column :global(.notice) {
    padding: var(--space-3) var(--space-4);
    border-radius: var(--radius-m);
    background: var(--raised);
    font-size: var(--text-m);
  }
  .column :global(.notice.error) {
    background: var(--danger-soft);
  }
  .column :global(.foot) {
    color: var(--muted);
    font-size: var(--text-m);
  }
  .column :global(.foot a) {
    color: var(--ink);
    font-weight: 600;
  }
</style>
