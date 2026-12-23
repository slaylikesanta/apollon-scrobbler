<script lang="ts">
  import "../app.css";
  import { Toast, ToastAction, ToastDescription, ToastRegion, ToastTitle } from "@ui-sdk/svelte/toast";
  import { onMount } from "svelte";
  import { watchForNewBuild } from "../lib/stale-build.ts";
  import { OFFSET_TAG } from "../lib/timezone.ts";
  import { m } from "../paraglide/messages.js";

  let { children } = $props();
  onMount(watchForNewBuild);
</script>

<svelte:head>
  <title>Apollon</title>
  <meta name="description" content={m.meta_description()} />
  <!-- Runs first: stores the browser's UTC offset so the server renders the same local times. -->
  {@html OFFSET_TAG}
</svelte:head>

{@render children()}

<ToastRegion>
  <Toast>
    <ToastTitle />
    <ToastDescription />
    <ToastAction />
  </Toast>
</ToastRegion>
