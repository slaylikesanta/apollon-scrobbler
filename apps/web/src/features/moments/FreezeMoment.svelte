<!-- Under an artist's head: the owner's button that freezes the page, and for everyone the link to the moments already frozen. -->
<script lang="ts">
  import { Button } from "@ui-sdk/svelte/button";
  import { m } from "../../paraglide/messages.js";
  import { momentsPath } from "../paths/index.ts";
  import { freezeMoment } from "./actions.ts";

  interface Props {
    artist: string;
    /** Moments this artist already has. */
    count: number;
    canEdit: boolean;
  }
  let { artist, count, canEdit }: Props = $props();

  let busy = $state(false);
  async function freeze() {
    if (busy) return;
    busy = true;
    try {
      await freezeMoment(artist);
    } finally {
      busy = false;
    }
  }
</script>

{#if canEdit || count > 0}
  <div class="moments">
    {#if canEdit}
      <Button type="button" data-variant="quiet" disabled={busy} onclick={freeze}>{m.moment_freeze()}</Button>
    {/if}
    {#if count > 0}
      <a class="num" href={momentsPath(artist)}>{m.moments_link({ count })}</a>
    {/if}
  </div>
{/if}

<style>
  .moments {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-3) var(--space-5);
  }
  a {
    color: var(--muted);
    font-size: var(--text-m);
    text-decoration: underline;
  }
  a:hover {
    color: var(--ink);
  }
</style>
