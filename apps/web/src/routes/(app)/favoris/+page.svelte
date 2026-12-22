<script lang="ts">
  import Favourites from "../../../features/favourites/Favourites.svelte";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
</script>

<svelte:head><title>{m.favourites_title()} · Apollon</title></svelte:head>

<Favourites
  owner={data.owner}
  obsession={data.favourites.obsession}
  past={data.past}
  loved={data.favourites.loved}
  lovedTotal={data.favourites.total}
  canEdit={data.viewer?.userName === data.owner}
/>
