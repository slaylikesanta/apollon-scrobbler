<!-- A Material Symbol (rounded), drawn with the current colour. -->
<script lang="ts">
  import { type IconName, iconPath } from "./icons.ts";

  let { name, size = 24, filled = false }: { name: IconName; size?: number; filled?: boolean } =
    $props();
</script>

<svg width={size} height={size} viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true">
  <path d={iconPath(name, filled)} />
</svg>

<style>
  svg {
    flex: none;
  }
</style>
