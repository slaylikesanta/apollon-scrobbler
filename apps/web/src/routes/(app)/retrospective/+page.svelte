<script lang="ts">
  import { Retrospective } from "../../../features/retrospective/index.ts";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
</script>

<svelte:head><title>{m.nav_retro()} {data.wrapped.year} · Apollon</title></svelte:head>

<Retrospective w={data.wrapped} years={data.years} thisYear={data.thisYear} />
