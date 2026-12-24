<script lang="ts">
  import { LostList } from "../../../features/lost/index.ts";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
</script>

<svelte:head><title>{m.lost_title()} · Apollon</title></svelte:head>

<LostList lost={data.lost} canEdit={data.viewer?.userName === data.owner} />
