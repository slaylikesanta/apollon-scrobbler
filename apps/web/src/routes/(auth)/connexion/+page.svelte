<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { Field, FieldLabel } from "@ui-sdk/svelte/field";
  import { Input } from "@ui-sdk/svelte/input";
  import { goto, refreshAll } from "$app/navigation";
  import { authClient, describeAuthError, oauthRedirect } from "../../../auth/index.ts";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
  let error = $state<string | null>(null);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    error = null;
    const { data: session, error: failure } = await authClient.signIn.email({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    if (failure || !session) {
      error = describeAuthError(failure).message;
      return;
    }
    // Signing in for an MCP client: the server answers with the next step of its authorization.
    const resume = oauthRedirect(session);
    if (resume) {
      window.location.assign(resume);
      return;
    }
    await goto(data.redirectTo ?? "/", { refreshAll: true });
    await refreshAll();
  }
</script>

<svelte:head><title>{m.title_signin()} · Apollon</title></svelte:head>

<h1>{m.signin_submit()}</h1>
{#if data.created && !error}<p class="notice">{m.signin_created()}</p>{/if}
{#if error}<p class="notice error" role="alert">{error}</p>{/if}

<form onsubmit={submit}>
  <Field>
    <FieldLabel>{m.field_email()}</FieldLabel>
    <Input name="email" type="email" autocomplete="email" placeholder={m.field_email_placeholder()} required />
  </Field>
  <Field>
    <FieldLabel>{m.field_password()}</FieldLabel>
    <Input
      name="password"
      type="password"
      autocomplete="current-password"
      placeholder={m.field_password_placeholder()}
      required
    />
  </Field>
  <Button type="submit">{m.signin_submit()}</Button>
</form>

{#if data.firstAccount}
  <p class="foot">{m.signin_no_account()} <a href="/inscription">{m.signin_create()}</a></p>
{/if}
