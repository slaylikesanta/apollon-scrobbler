<!-- A sun on the light theme, a moon on the dark one. CSS picks it, as only the browser knows the device's setting. -->
<script lang="ts">
  import { Icon } from "../../ui/kit/index.ts";

  let { size = 18 }: { size?: number } = $props();
</script>

<span class="sun"><Icon name="sun" {size} /></span><span class="moon"><Icon name="moon" {size} /></span>

<style>
  span {
    display: flex;
  }
  .moon,
  :global([data-theme="dark"]) .sun {
    display: none;
  }
  :global([data-theme="dark"]) .moon {
    display: flex;
  }
  @media (prefers-color-scheme: dark) {
    :global([data-theme="system"]) .sun {
      display: none;
    }
    :global([data-theme="system"]) .moon {
      display: flex;
    }
  }
</style>
