<script lang="ts">
  import Shell from "../../features/shell/Shell.svelte";

  let { data, children } = $props();
</script>

<Shell viewer={data.viewer} years={data.years} thisYear={data.thisYear}>
  {@render children()}
</Shell>
