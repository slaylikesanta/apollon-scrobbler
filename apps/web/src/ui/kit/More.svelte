<!--
  The end of a list that loads as it is read: asks for the next rows when it comes near the screen. It is also a
  button, for a retry after an error (which stops the automatic loading) and for keyboards.
-->
<script lang="ts">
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

<button type="button" bind:this={end} onclick={onmore} disabled={loading}>
  {loading ? m.loading() : failed ? m.retry() : m.see_more()}
</button>

<style>
  button {
    justify-self: center;
    padding: 10px 20px;
    border: 0;
    border-radius: 999px;
    background: var(--raised);
    font-weight: 600;
  }
  button:hover {
    background: var(--hover);
  }
</style>
