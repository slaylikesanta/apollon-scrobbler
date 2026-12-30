<!--
  A square sleeve (round for artists). Tries each artwork source in turn; the last one, a /covers lookup,
  is retried once after a pause (a first visit asks for many new covers at once). A plain tile while it
  loads; a note on it only once no source has any artwork.
-->
<script lang="ts">
  import { iconPath } from "../kit/icons.ts";
  import { artworkSources, type Lookup } from "./artwork.ts";

  interface Props {
    /** Round for artists. */
    round?: boolean;
    /** Ask for the small image (lists, rows). */
    small?: boolean;
    mbid?: string | null;
    lookup?: Lookup;
    /** Tried after `lookup` finds nothing (a track without a sleeve: its artist's photo). */
    fallback?: Lookup;
    youtube?: string | null;
    radius?: string;
  }
  let { round = false, small = false, mbid, lookup, fallback, youtube, radius }: Props = $props();

  const sources = $derived([
    ...artworkSources(mbid, lookup, small ? 250 : 500, youtube),
    ...(fallback ? artworkSources(null, fallback, small ? 250 : 500) : []),
  ]);
  // A string, so a reload that yields the same sources (clicking the current page again) changes nothing.
  const key = $derived(sources.join("|"));
  let index = $state(0);
  let retried = $state(false);
  /** Every source was tried, the last one twice: there is no artwork. */
  let exhausted = $state(false);
  /** The source that finished loading: the image shows only while it is still the one asked for. */
  let loadedSrc = $state<string | null>(null);

  $effect(() => {
    void key;
    index = 0;
    retried = false;
    exhausted = false;
  });

  const src = $derived(sources[index]);
  const loaded = $derived(src !== undefined && loadedSrc === src);
  let img: HTMLImageElement | undefined = $state();

  // An image that loaded (or failed) before hydration fired its event before anyone listened.
  $effect(() => {
    void src;
    if (!img?.complete) return;
    if (img.naturalWidth > 0) loadedSrc = img.getAttribute("src");
    else failed();
  });

  function failed() {
    if (index < sources.length - 1) index += 1;
    else if (!retried) {
      retried = true;
      const again = index;
      index = sources.length;
      setTimeout(() => (index = again), 4000);
    } else {
      index = sources.length;
      exhausted = true;
    }
  }
</script>

<div
  class="cover"
  aria-hidden="true"
  style:border-radius={round ? "50%" : (radius ?? "var(--mtrl-sys-shape-corner-small)")}
>
  {#if exhausted || sources.length === 0}
    <svg viewBox="0 -960 960 960" fill="currentColor"><path d={iconPath("note")} /></svg>
  {/if}
  {#if src}
    <img
      bind:this={img}
      {src}
      alt=""
      loading="lazy"
      decoding="async"
      class={{ loaded }}
      onload={(event) => (loadedSrc = event.currentTarget.getAttribute("src"))}
      onerror={failed}
    />
  {/if}
</div>

<style>
  .cover {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
    overflow: hidden;
    flex: none;
    background: var(--mtrl-sys-color-surface-container-highest);
    color: var(--mtrl-sys-color-on-surface-variant);
  }
  svg {
    position: absolute;
    inset: 32%;
    width: 36%;
    height: 36%;
  }
  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
    transition: opacity 200ms;
  }
  img.loaded {
    opacity: 1;
  }
</style>
