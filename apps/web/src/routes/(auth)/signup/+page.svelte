<script lang="ts">
  import { Button, TextField } from "material/svelte";
  import { goto } from "$app/navigation";
  import { authClient, describeAuthError, type AuthFailure } from "../../../auth/index.ts";
  import { MIN_PASSWORD, validateUserName } from "../../../features/auth/validation.ts";
  import { m } from "../../../paraglide/messages.js";

  let userName = $state("");
  let failure = $state<AuthFailure | null>(null);
  const nameError = $derived(userName ? validateUserName(userName) : null);
  const fieldError = (field: AuthFailure["field"]) =>
    failure && failure.field === field ? failure.message : undefined;

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (nameError) return;
    const form = new FormData(event.currentTarget as HTMLFormElement);
    failure = null;
    if (String(form.get("password") ?? "").length < MIN_PASSWORD) {
      failure = { field: "password", message: m.auth_err_password_short() };
      return;
    }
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
    await goto(session.data ? "/settings#players" : "/login?created=1", { refreshAll: true });
  }
</script>

<svelte:head><title>{m.title_signup()} · Apollon</title></svelte:head>

<h1 class="mtrl-headline-large">{m.signin_create()}</h1>
<p class="mtrl-body-large quiet">{m.signup_intro()}</p>
{#if failure && !failure.field}<p class="mtrl-body-large error" role="alert">{failure.message}</p>{/if}

<form onsubmit={submit}>
  <TextField
    variant="outlined"
    name="username"
    label={m.field_username()}
    autocomplete="username"
    required
    value={userName}
    oninput={(event: CustomEvent<{ value: string }>) => (userName = event.detail.value)}
    error={Boolean(nameError || fieldError("username"))}
    supportingText={nameError ?? fieldError("username")}
  />
  <TextField
    variant="outlined"
    name="email"
    type="email"
    label={m.field_email()}
    autocomplete="email"
    inputmode="email"
    required
    error={Boolean(fieldError("email"))}
    supportingText={fieldError("email")}
  />
  <TextField
    variant="outlined"
    name="password"
    type="password"
    label={m.field_password()}
    autocomplete="new-password"
    required
    error={Boolean(fieldError("password"))}
    supportingText={fieldError("password") ?? m.field_password_min({ count: MIN_PASSWORD })}
  />
  <Button type="submit" size="m">{m.signup_submit()}</Button>
</form>
