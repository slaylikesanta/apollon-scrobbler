<!--
  The head of an artist's, an album's or a track's page: a banner with the name at its foot. An artist's is their photo;
  an album's or a track's is its sleeve, over the colours of that sleeve. Without a picture it is a plain card.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { artworkSources, Cover, type Lookup } from "../cover/index.ts";

  interface Props {
    /** What the page is about ("Artiste"). */
    kind: string;
    title: string;
    href?: string;
    lookup: Lookup;
    /** A picture to show before the one looked up. */
    photo?: string | null;
    /** The lines under the name. */
    children?: Snippet;
  }
  let { kind, title, href, lookup, photo, children }: Props = $props();

  const isArtist = $derived(lookup.kind === "artist");
  const sources = $derived([
    ...(photo ? [photo] : []),
    ...(isArtist ? artworkSources(null, lookup, 1000) : []),
    ...artworkSources(null, lookup, 500),
  ]);
  // A string, so a reload that yields the same sources changes nothing.
  const key = $derived(sources.join("|"));
  let index = $state(0);
  $effect(() => {
    void key;
    index = 0;
  });
  const src = $derived(sources[index]);

  let img: HTMLImageElement | undefined = $state();
  // An image that failed before hydration fired its event before anyone listened.
  $effect(() => {
    if (src && img?.complete && img.naturalWidth === 0) index += 1;
  });
</script>

<header class={{ pictured: src, artist: isArtist }}>
  {#if src}
    <img bind:this={img} {src} alt="" fetchpriority="high" onerror={() => (index += 1)} />
    <span class="shade"></span>
  {/if}
  <div class="content">
    {#if !isArtist}
      <span class="sleeve"><Cover {lookup} radius="var(--mtrl-sys-shape-corner-medium)" /></span>
    {/if}
    <div class="text">
      <span class="mtrl-label-large">{kind}</span>
      <h1 class="mtrl-display-medium">{#if href}<a {href}>{title}</a>{:else}{title}{/if}</h1>
      {@render children?.()}
    </div>
  </div>
</header>

<style>
  header {
    position: relative;
    display: grid;
    align-items: end;
    isolation: isolate;
    overflow: hidden;
    border-radius: var(--mtrl-sys-shape-corner-extra-large);
    background: var(--mtrl-sys-color-surface-container);
  }
  /* White on the picture, in a light theme too, and before the picture is there. */
  .pictured {
    background: color-mix(in srgb, var(--mtrl-sys-color-scrim) 80%, var(--mtrl-sys-color-surface));
    color: #fff;
  }
  .artist.pictured {
    min-height: clamp(300px, 36vw, 440px);
  }
  img,
  .shade {
    position: absolute;
    z-index: -1;
    inset: 0;
    width: 100%;
    height: 100%;
  }
  /* Faces are in the upper part of a photo. */
  img {
    object-fit: cover;
    object-position: 50% 22%;
  }
  /* Only the colours of a sleeve: it is shown whole beside the title. */
  header:not(.artist) img {
    scale: 1.4;
    filter: blur(56px);
  }
  /* Dark enough for white at 4.5:1 over a white picture. */
  .shade {
    background: rgb(0 0 0 / 0.56);
  }
  .artist .shade {
    background: linear-gradient(transparent 30%, rgb(0 0 0 / 0.6) 72%, rgb(0 0 0 / 0.76));
  }
  .content {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: var(--mtrl-space-200) var(--mtrl-space-300);
    min-width: 0;
    padding: var(--mtrl-space-300);
  }
  .sleeve {
    width: clamp(144px, 20vw, 232px);
    flex: none;
  }
  .text {
    display: grid;
    flex: 1 1 260px;
    justify-items: start;
    gap: var(--mtrl-space-50);
    min-width: 0;
  }
  h1 {
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  /* A compact window: the banner runs to its edges, under the app bar. */
  @media (max-width: 599px) {
    header {
      margin: calc(-1 * var(--mtrl-space-200)) calc(-1 * var(--page-x)) 0;
      border-radius: 0;
    }
    .content {
      padding: var(--mtrl-space-200) var(--page-x);
    }
    h1 {
      font-size: var(--mtrl-sys-typescale-display-small-size, 36px);
      line-height: 1.2;
    }
  }
</style>
