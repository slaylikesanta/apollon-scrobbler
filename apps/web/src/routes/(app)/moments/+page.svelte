<script lang="ts">
  import { Moments } from "../../../features/moments/index.ts";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
</script>

<svelte:head><title>{m.moments_title()} · {data.moments.artist} · Apollon</title></svelte:head>

<Moments data={data.moments} chosen={data.chosen} />
