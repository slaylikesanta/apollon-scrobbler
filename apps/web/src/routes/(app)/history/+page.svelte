<script lang="ts">
  import { lovedSet } from "../../../features/favourites/index.ts";
  import History from "../../../features/history/History.svelte";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
</script>

<svelte:head><title>{m.history_title()} · Apollon</title></svelte:head>

<History
  owner={data.owner}
  first={data.first}
  total={data.profile.listenCount}
  loved={lovedSet(data.loved)}
  canEdit={data.viewer?.userName === data.owner}
/>
