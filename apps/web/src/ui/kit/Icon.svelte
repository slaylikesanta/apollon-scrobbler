<!-- Line icons, 24×24, drawn with the current colour. -->
<script lang="ts">
  import { type IconName, PATHS } from "./icons.ts";

  let { name, size = 22, filled = false }: { name: IconName; size?: number; filled?: boolean } =
    $props();
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={filled ? "currentColor" : "none"}
  stroke="currentColor"
  stroke-width={name === "more" ? 3 : 1.5}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  <path d={PATHS[name]} />
</svg>

<style>
  svg {
    flex: none;
  }
</style>
