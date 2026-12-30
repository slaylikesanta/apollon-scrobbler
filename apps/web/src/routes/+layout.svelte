<script lang="ts">
  import "material/styles/typography";
  import "material/styles/space";
  import "material/styles/button";
  import "material/styles/icon-button";
  import "material/styles/card";
  import "material/styles/list";
  import "material/styles/chips";
  import "material/elements/preupgrade.css";
  import "../app.css";
  import { onMount } from "svelte";
  import { watchForNewBuild } from "../lib/stale-build.ts";
  import { OFFSET_TAG } from "../lib/timezone.ts";
  import { m } from "../paraglide/messages.js";
  import { SnackbarHost } from "../ui/snackbar/index.ts";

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
<SnackbarHost />
