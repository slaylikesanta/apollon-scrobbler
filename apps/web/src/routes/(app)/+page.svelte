<script lang="ts">
  import Home from "../../features/home/Home.svelte";
  import { m } from "../../paraglide/messages.js";

  let { data } = $props();
</script>

<svelte:head><title>{m.nav_home()} · Apollon</title></svelte:head>

<Home data={data.home} owner={data.viewer?.userName === data.owner} />
