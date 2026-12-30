<!-- A link that looks like Material's button (its Button is a <button>, which leads nowhere). -->
<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    href: string;
    variant?: "filled" | "tonal" | "outlined" | "text";
    children: Snippet;
  }
  let { href, variant = "text", children }: Props = $props();
</script>

<a {href} class="mtrl-button mtrl-button--{variant} mtrl-button--s mtrl-button--round">
  <span class="mtrl-button__text">{@render children()}</span>
</a>

<style>
  a {
    flex: none;
    text-decoration: none;
  }
</style>
