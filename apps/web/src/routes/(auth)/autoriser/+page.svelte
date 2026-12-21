<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { authClient, oauthRedirect } from "../../../auth/index.ts";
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

<h1>{m.consent_title({ client })}</h1>
{#if !data.valid || error}
  <p class="notice error" role="alert">{error ?? m.consent_invalid()}</p>
{:else}
  <p class="lead">{m.consent_body({ client })}</p>
  <ul>
    <li>{m.consent_read()}</li>
    <li>{m.consent_write()}</li>
  </ul>
  <p class="lead">{m.consent_as({ user: data.userName })}</p>
  <div class="actions">
    <Button data-variant="quiet" onclick={() => answer(false)}>{m.consent_deny()}</Button>
    <Button onclick={() => answer(true)}>{m.consent_allow()}</Button>
  </div>
{/if}

<style>
  ul {
    display: grid;
    gap: var(--space-2);
    padding-left: 1.2em;
  }
  .actions {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-2);
  }
</style>
