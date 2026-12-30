<!-- An error page: the status, what happened, and a way back home. -->
<script lang="ts">
  import { Button } from "material/svelte";
  import { m } from "../../paraglide/messages.js";
  import { LinkButton } from "../../ui/kit/index.ts";

  let { status }: { status: number } = $props();
  const missing = $derived(status === 404);
</script>

<svelte:head><title>{missing ? m.notfound_title() : m.error_title()} · Apollon</title></svelte:head>

<div class="error">
  <span class="mtrl-label-large quiet">{m.error_page_overline({ status: String(status) })}</span>
  <h1 class="mtrl-headline-large">{missing ? m.notfound_title() : m.error_title()}</h1>
  <p class="mtrl-body-large quiet">{missing ? m.notfound_text() : m.error_generic()}</p>
  <div class="actions">
    <LinkButton variant="filled" href="/">{m.back_home()}</LinkButton>
    {#if !missing}<Button variant="tonal" onclick={() => location.reload()}>{m.retry()}</Button>{/if}
  </div>
</div>

<style>
  .error {
    display: grid;
    align-content: center;
    justify-items: start;
    gap: var(--mtrl-space-100);
    min-height: 60dvh;
    max-width: 560px;
    padding: var(--mtrl-space-400) var(--page-x);
  }
  .actions {
    display: flex;
    gap: var(--mtrl-space-100);
    margin-top: var(--mtrl-space-200);
  }
</style>
