<!-- Under an artist's head: the owner's button that freezes the page, and for everyone the link to the moments already frozen. -->
<script lang="ts">
  import { Button } from "material/svelte";
  import { m } from "../../paraglide/messages.js";
  import { iconMarkup, LinkButton } from "../../ui/kit/index.ts";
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
      <Button variant="tonal" icon={iconMarkup("freeze")} disabled={busy} onclick={freeze}>{m.moment_freeze()}</Button>
    {/if}
    {#if count > 0}
      <LinkButton href={momentsPath(artist)}>{m.moments_link({ count })}</LinkButton>
    {/if}
  </div>
{/if}

<style>
  .moments {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--mtrl-space-100);
  }
</style>
