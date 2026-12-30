<!-- Sign-in, first account and OAuth consent: the name in the app bar, then one narrow column. -->
<script lang="ts">
  import { AppBar } from "material/svelte";

  let { children } = $props();
</script>

<div class="frame">
  <AppBar headline="Apollon" ariaLabel="Apollon" />
  <main>{@render children()}</main>
</div>

<style>
  .frame {
    --mtrl-top-app-bar-position: sticky;
  }
  main {
    display: grid;
    gap: var(--mtrl-space-300);
    width: min(440px, 100%);
    margin: 0 auto;
    padding: clamp(var(--mtrl-space-300), 8vh, 96px) var(--page-x) var(--mtrl-space-600);
  }
  main :global(form) {
    display: grid;
    gap: var(--mtrl-space-200);
  }
  main :global(.error) {
    color: var(--mtrl-sys-color-error);
  }
</style>
