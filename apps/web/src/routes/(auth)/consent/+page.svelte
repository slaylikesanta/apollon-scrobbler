<script lang="ts">
  import { Button } from "material/svelte";
  import { authClient, oauthRedirect } from "../../../auth/index.ts";
  import { Icon } from "../../../ui/kit/index.ts";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
  let error = $state<string | null>(null);
  const client = $derived(data.clientName ?? m.consent_unknown_client());

  // The client plugin adds the signed query of this page to the call.
  async function answer(accept: boolean) {
    error = null;
    const { data: next, error: failure } = await authClient.$fetch("/oauth2/consent", {
      method: "POST",
      body: { accept },
    });
    const url = oauthRedirect(next);
    if (failure || !url) {
      error = m.consent_invalid();
      return;
    }
    window.location.assign(url);
  }
</script>

<svelte:head><title>{m.title_consent()} · Apollon</title></svelte:head>

<h1 class="mtrl-headline-large">{m.consent_title({ client })}</h1>
{#if !data.valid || error}
  <p class="mtrl-body-large error" role="alert">{error ?? m.consent_invalid()}</p>
{:else}
  <p class="mtrl-body-large">{m.consent_body({ client })}</p>
  <ul class="mtrl-body-large">
    {#each [m.consent_read(), m.consent_write()] as right (right)}<li><Icon name="check" /><span>{right}</span></li>{/each}
  </ul>
  <p class="mtrl-body-medium quiet">{m.consent_as({ user: data.userName })}</p>
  <div class="actions">
    <Button variant="text" onclick={() => answer(false)}>{m.consent_deny()}</Button>
    <Button onclick={() => answer(true)}>{m.consent_allow()}</Button>
  </div>
{/if}

<style>
  ul {
    display: grid;
    gap: var(--mtrl-space-150);
  }
  li {
    display: flex;
    gap: var(--mtrl-space-200);
  }
  .actions {
    display: flex;
    justify-content: end;
    gap: var(--mtrl-space-100);
  }
</style>
