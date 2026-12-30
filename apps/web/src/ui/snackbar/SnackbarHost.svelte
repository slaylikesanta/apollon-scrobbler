<!-- Shows the messages sent by `toast()`: once, in the root layout. -->
<script lang="ts">
  import { Snackbar } from "material/svelte";
  import { current } from "./snackbar.ts";
</script>

{#key $current?.id}
  {#if $current}
    <Snackbar
      open
      message={$current.text}
      action={$current.action?.label}
      duration={String($current.duration)}
      onaction={() => $current?.action?.onAction()}
    />
  {/if}
{/key}

<style>
  /* Over the navigation bar of a compact window, not on it. */
  @media (max-width: 599px) {
    :global(m-snackbar)::part(snackbar) {
      bottom: calc(80px + env(safe-area-inset-bottom) + var(--mtrl-space-200));
    }
  }
</style>
