<script lang="ts">
  import "../app.css";
  import { Toast, ToastDescription, ToastRegion, ToastTitle } from "@ui-sdk/svelte/toast";
  import { onMount } from "svelte";
  import { provideTheme } from "../features/theme/index.ts";
  import { watchForNewBuild } from "../lib/stale-build.ts";
  import { applyTheme, flipped, type Theme } from "../lib/theme.ts";
  import { OFFSET_TAG } from "../lib/timezone.ts";
  import { m } from "../paraglide/messages.js";

  let { data, children } = $props();
  // From the server's answer, then from the choice just made (it applies at once, without a reload).
  let theme = $derived(data.theme);
  function choose(t: Theme) {
    applyTheme(t);
    theme = t;
  }
  provideTheme({
    get current() {
      return theme;
    },
    choose,
    flip: () => choose(flipped(theme, matchMedia("(prefers-color-scheme: dark)").matches)),
  });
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
  </Toast>
</ToastRegion>
