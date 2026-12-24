<script lang="ts">
  import Search from "../../../features/search/Search.svelte";
  import { m } from "../../../paraglide/messages.js";

  let { data } = $props();
</script>

<svelte:head><title>{data.q ? `${data.q} · ` : ""}{m.search_title()} · Apollon</title></svelte:head>

<Search q={data.q} results={data.results} />
