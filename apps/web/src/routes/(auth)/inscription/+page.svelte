<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { Field, FieldDescription, FieldLabel } from "@ui-sdk/svelte/field";
  import { Input } from "@ui-sdk/svelte/input";
  import { goto } from "$app/navigation";
  import { authClient, describeAuthError, type AuthFailure } from "../../../auth/index.ts";
  import { MIN_PASSWORD, validateUserName } from "../../../features/auth/validation.ts";
  import { m } from "../../../paraglide/messages.js";

  let userName = $state("");
  let failure = $state<AuthFailure | null>(null);
  const nameError = $derived(userName ? validateUserName(userName) : null);
  const fieldError = (field: AuthFailure["field"]) =>
    failure && failure.field === field ? failure.message : null;

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (nameError) return;
    const form = new FormData(event.currentTarget as HTMLFormElement);
    failure = null;
    const { error } = await authClient.signUp.email({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      name: userName,
      username: userName,
    });
    if (error) {
      failure = describeAuthError(error);
      return;
    }
    // Better Auth signs the new account in unless the server says otherwise: then ask to sign in.
    const session = await authClient.getSession();
    await goto(session.data ? "/reglages#lecteurs" : "/connexion?cree=1", { refreshAll: true });
  }
</script>

<svelte:head><title>{m.title_signup()} · Apollon</title></svelte:head>

<h1>{m.signin_create()}</h1>
<p class="lead">{m.signup_intro()}</p>
{#if failure && !failure.field}<p class="notice error" role="alert">{failure.message}</p>{/if}

<form onsubmit={submit}>
  <Field>
    <FieldLabel>{m.field_username()}</FieldLabel>
    <Input
      name="username"
      autocomplete="username"
      placeholder={m.field_username_placeholder()}
      required
      bind:value={userName}
      aria-invalid={nameError || fieldError("username") ? "true" : undefined}
    />
    {#if nameError || fieldError("username")}
      <p class="field-error" role="alert">{nameError ?? fieldError("username")}</p>
    {/if}
  </Field>
  <Field>
    <FieldLabel>{m.field_email()}</FieldLabel>
    <Input name="email" type="email" autocomplete="email" placeholder={m.field_email_placeholder()} required />
    {#if fieldError("email")}<p class="field-error" role="alert">{fieldError("email")}</p>{/if}
  </Field>
  <Field>
    <FieldLabel>{m.field_password()}</FieldLabel>
    <Input name="password" type="password" autocomplete="new-password" minlength={MIN_PASSWORD} required />
    <FieldDescription>{m.field_password_min({ count: MIN_PASSWORD })}</FieldDescription>
    {#if fieldError("password")}<p class="field-error" role="alert">{fieldError("password")}</p>{/if}
  </Field>
  <Button type="submit">{m.signup_submit()}</Button>
</form>

<style>
  .field-error {
    color: var(--down);
    font-size: 13px;
  }
</style>
