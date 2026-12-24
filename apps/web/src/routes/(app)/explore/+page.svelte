<script lang="ts">
  import { Explorer } from "../../../features/explorer/index.ts";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
  const s = $derived(data.explorer.search);
</script>

<svelte:head>
  <title>{[s.titre ?? s.album, s.artiste, m.explore_title()].filter(Boolean).join(" · ")} · Apollon</title>
</svelte:head>

<Explorer data={data.explorer} owner={data.owner} canEdit={data.viewer?.userName === data.owner} />
