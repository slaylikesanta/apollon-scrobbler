<!-- An error page in the site's style: the status as an overline, what happened, and a way back home. -->
<script lang="ts">
  import { m } from "../../paraglide/messages.js";

  let { status }: { status: number } = $props();
  const missing = $derived(status === 404);
</script>

<svelte:head><title>{missing ? m.notfound_title() : m.error_title()} · Apollon</title></svelte:head>

<div class="error">
  <span class="overline">{m.error_page_overline({ status: String(status) })}</span>
  <h1>{missing ? m.notfound_title() : m.error_title()}</h1>
  <p>{missing ? m.notfound_text() : m.error_generic()}</p>
  <div class="actions">
    <a class="pill light" href="/">{m.back_home()}</a>
    {#if !missing}
      <button type="button" class="pill" onclick={() => location.reload()}>{m.retry()}</button>
    {/if}
  </div>
</div>

<style>
  .error {
    display: grid;
    align-content: center;
    justify-items: start;
    gap: var(--space-3);
    min-height: 60dvh;
    max-width: 560px;
    padding: var(--space-6) var(--page-x);
  }
  h1 {
    font-size: var(--text-page);
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  p {
    color: var(--muted);
    font-size: var(--text-l);
    line-height: 1.5;
  }
  .actions {
    display: flex;
    gap: var(--space-2);
    margin-top: var(--space-3);
  }
  .pill {
    display: inline-flex;
    align-items: center;
    height: 36px;
    padding: 0 18px;
    border: 0;
    border-radius: 999px;
    background: var(--chip);
    color: var(--ink);
    font: inherit;
    font-size: var(--text-m);
    font-weight: 600;
  }
  .light {
    background: var(--ink);
    color: var(--on-ink);
  }
</style>
