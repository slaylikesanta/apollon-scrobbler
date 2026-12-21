<script lang="ts">
  import Shell from "../../features/shell/Shell.svelte";

  let { data, children } = $props();
</script>

<Shell viewer={data.viewer}>
  {@render children()}
</Shell>
