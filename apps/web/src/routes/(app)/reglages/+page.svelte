<script lang="ts">
  import { Settings } from "../../../features/settings/index.ts";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
</script>

<svelte:head><title>{m.nav_settings()} · Apollon</title></svelte:head>

<Settings me={data.me} keys={data.keys} instance={data.instance} origin={data.origin} />
