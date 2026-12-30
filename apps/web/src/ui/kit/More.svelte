<!--
  The end of a list that loads as it is read: asks for the next rows when it comes near the screen. It is also a
  button, for a retry after an error (which stops the automatic loading) and for keyboards.
-->
<script lang="ts">
  import { Button, LoadingIndicator } from "material/svelte";
  import { m } from "../../paraglide/messages.js";

  interface Props {
    loading: boolean;
    failed: boolean;
    onmore: () => void;
  }
  let { loading, failed, onmore }: Props = $props();

  let end: HTMLElement | undefined = $state();
  // Observed again after each page: an end still in view then loads the next one.
  $effect(() => {
    if (!end || loading || failed) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) onmore();
      },
      { rootMargin: "800px" },
    );
    observer.observe(end);
    return () => observer.disconnect();
  });
</script>

<div bind:this={end}>
  {#if loading}<LoadingIndicator ariaLabel={m.loading()} />
  {:else}<Button variant="tonal" onclick={onmore}>{failed ? m.retry() : m.see_more()}</Button>{/if}
</div>

<style>
  div {
    display: grid;
    place-items: center;
    min-height: 48px;
  }
</style>
