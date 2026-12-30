<!--
  Sign in to the instance: e-mail and password (password managers fill them: autocomplete username and
  current-password), errors under the field they concern, then back where the visitor was going or on to
  the MCP client's authorization.
-->
<script lang="ts">
  import { Button, TextField } from "material/svelte";
  import { goto } from "$app/navigation";
  import { authClient, type AuthFailure, describeAuthError, oauthRedirect } from "../../../auth/index.ts";
  import { m } from "../../../paraglide/messages.js";
  import { iconMarkup } from "../../../ui/kit/index.ts";

  let { data } = $props();
  let failure = $state<AuthFailure | null>(null);
  let pending = $state(false);
  let shown = $state(false);
  const errorOf = (field: AuthFailure["field"]) => (failure?.field === field ? failure?.message : undefined);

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

<h1 class="mtrl-headline-large">{m.signin_title()}</h1>
{#if data.created && !failure}<p class="mtrl-body-large" role="status">{m.signin_created()}</p>{/if}
{#if failure && !failure.field}<p class="mtrl-body-large error" role="alert">{failure.message}</p>{/if}

<form onsubmit={submit}>
  <TextField
    variant="outlined"
    name="email"
    type="email"
    label={m.field_email()}
    autocomplete="username"
    inputmode="email"
    required
    error={Boolean(errorOf("email"))}
    supportingText={errorOf("email")}
  />
  <TextField
    variant="outlined"
    name="password"
    type={shown ? "text" : "password"}
    label={m.field_password()}
    autocomplete="current-password"
    required
    error={Boolean(errorOf("password"))}
    supportingText={errorOf("password")}
    trailingIcon={iconMarkup(shown ? "eye-off" : "eye")}
    trailingIconLabel={shown ? m.password_hide() : m.password_show()}
    ontrailing={() => (shown = !shown)}
  />
  <Button type="submit" size="m" disabled={pending}>{m.signin_submit()}</Button>
</form>
