<!--
  Sign in to the instance: e-mail and password (password managers fill them: autocomplete username and
  current-password), errors under the field they concern, then back where the visitor was going or on to
  the MCP client's authorization.
-->
<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { Field, FieldLabel } from "@ui-sdk/svelte/field";
  import { Input } from "@ui-sdk/svelte/input";
  import { goto } from "$app/navigation";
  import { authClient, type AuthFailure, describeAuthError, oauthRedirect } from "../../../auth/index.ts";
  import { m } from "../../../paraglide/messages.js";
  import { Icon } from "../../../ui/kit/index.ts";

  let { data } = $props();
  let failure = $state<AuthFailure | null>(null);
  let pending = $state(false);
  let shown = $state(false);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const form = new FormData(event.currentTarget as HTMLFormElement);
    failure = null;
    pending = true;
    try {
      const { data: session, error } = await authClient.signIn.email({
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      });
      if (error || !session) {
        failure = describeAuthError(error);
        return;
      }
      // Signing in for an MCP client: the server answers with the next step of its authorization.
      const resume = oauthRedirect(session);
      if (resume) {
        window.location.assign(resume);
        return;
      }
      await goto(data.redirectTo ?? "/", { refreshAll: true });
    } catch {
      failure = { message: m.signin_failed() };
    } finally {
      pending = false;
    }
  }
</script>

<svelte:head><title>{m.title_signin()} · Apollon</title></svelte:head>

<h1>{m.signin_title()}</h1>
{#if data.created && !failure}<p class="notice">{m.signin_created()}</p>{/if}
{#if failure && !failure.field}<p class="notice error" role="alert">{failure.message}</p>{/if}

<form onsubmit={submit}>
  <Field invalid={failure?.field === "email" ? true : undefined}>
    <FieldLabel>{m.field_email()}</FieldLabel>
    <Input
      name="email"
      type="email"
      autocomplete="username"
      inputmode="email"
      autocapitalize="none"
      spellcheck={false}
      placeholder={m.field_email_placeholder()}
      required
    />
    {#if failure?.field === "email"}<span class="field-error" role="alert">{failure.message}</span>{/if}
  </Field>
  <Field invalid={failure?.field === "password" ? true : undefined}>
    <FieldLabel>{m.field_password()}</FieldLabel>
    <span class="password">
      <Input
        name="password"
        type={shown ? "text" : "password"}
        autocomplete="current-password"
        placeholder={m.field_password_placeholder()}
        required
      />
      <button
        type="button"
        class="reveal"
        aria-label={shown ? m.password_hide() : m.password_show()}
        aria-pressed={shown}
        onclick={() => (shown = !shown)}><Icon name={shown ? "eye-off" : "eye"} size={18} /></button
      >
    </span>
    {#if failure?.field === "password"}<span class="field-error" role="alert">{failure.message}</span>{/if}
  </Field>
  <Button type="submit" disabled={pending}>{m.signin_submit()}</Button>
</form>

<style>
  .password {
    position: relative;
    display: block;
  }
  .password :global([data-slot="input"]) {
    padding-right: 48px;
  }
  .reveal {
    position: absolute;
    top: 4px;
    right: 4px;
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--muted);
    cursor: pointer;
  }
  .reveal:hover {
    background: rgb(255 255 255 / 8%);
    color: var(--ink);
  }
</style>
