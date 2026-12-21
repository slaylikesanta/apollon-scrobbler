<!-- Sign-in, first account and OAuth consent: one narrow card on the black page, the wordmark above it. -->
<script lang="ts">
  let { children } = $props();
</script>

<main>
  <a class="brand" href="/">Apollon<span>.</span></a>
  <div class="card">{@render children()}</div>
</main>

<style>
  main {
    display: grid;
    place-content: center;
    gap: var(--space-5);
    min-height: 100dvh;
    padding: var(--space-5) var(--page-x);
  }
  .brand {
    justify-self: center;
    font-size: 28px;
    font-weight: 800;
    letter-spacing: -0.04em;
  }
  .brand span {
    color: var(--accent);
  }
  .card {
    display: grid;
    gap: var(--space-4);
    width: min(400px, 100vw - 2 * var(--page-x));
    padding: var(--space-5);
    border-radius: var(--radius-l);
    background: var(--surface);
  }
  .card :global(h1) {
    font-size: 26px;
    font-weight: 800;
    letter-spacing: -0.03em;
  }
  .card :global(.lead) {
    color: var(--muted);
  }
  .card :global(form) {
    display: grid;
    gap: var(--space-4);
  }
  .card :global(.notice) {
    padding: var(--space-3);
    border-radius: var(--radius-m);
    background: var(--raised);
  }
  .card :global(.notice.error) {
    background: color-mix(in srgb, var(--down) 18%, transparent);
  }
  .card :global(.foot) {
    color: var(--muted);
    font-size: 14px;
    text-align: center;
  }
  .card :global(.foot a) {
    color: var(--ink);
    font-weight: 600;
  }
</style>
