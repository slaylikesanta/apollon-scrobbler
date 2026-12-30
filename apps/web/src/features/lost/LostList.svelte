<!-- Every artist lost sight of, most played first, each with the two answers (the row leaves once answered).
  Only the owner gets it. -->
<script lang="ts">
  import { Button } from "material/svelte";
  import { SvelteSet } from "svelte/reactivity";
  import type { LostArtists } from "../../api/index.ts";
  import { formatDate, formatPlays } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover } from "../../ui/cover/index.ts";
  import { Empty, PageHead } from "../../ui/kit/index.ts";
  import { explorerPath } from "../paths/index.ts";
  import { hideArtist, keepArtist } from "./actions.ts";
  import { lostStatement } from "./model.ts";

  let { lost }: { lost: LostArtists } = $props();

  /** Artists whose answer is on its way: the other rows stay usable. */
  const busy = new SvelteSet<string>();
  async function answer(action: (artist: string) => Promise<void>, artist: string) {
    if (busy.has(artist)) return;
    busy.add(artist);
    try {
      await action(artist);
    } finally {
      busy.delete(artist);
    }
  }
</script>

<div class="page">
  <PageHead
    statement={lostStatement(lost.remaining, lost.years)}
    lead={`${m.lost_lead({ min: lost.minListens })} ${m.lost_lead_owner()}`}
  />

  {#if lost.artists.length > 0}
    <div class="mtrl-list mtrl-list--segmented mtrl-list--tone-surface-container">
      <ul class="mtrl-list__content">
        {#each lost.artists as a, i (a.artist)}
          <li class="mtrl-list__item mtrl-list__item--two-line">
            <a class="mtrl-list__action" href={explorerPath({ periode: "all_time", artiste: a.artist })} aria-labelledby="lost-{i}"></a>
            <span class="mtrl-list__leading mtrl-list__leading--avatar"><Cover small round lookup={{ kind: "artist", artist: a.artist }} /></span>
            <span class="mtrl-list__text">
              <span class="mtrl-list__headline" id="lost-{i}">{a.artist}</span>
              <span class="mtrl-list__supporting num">
                {formatPlays(a.listenCount)} · {m.lost_last({ track: a.lastTrack, date: formatDate(a.lastListenedAt) })}
              </span>
            </span>
            <span class="mtrl-list__trailing actions" data-list-control>
              <Button
                variant="text"
                ariaLabel={`${m.lost_hide()} : ${a.artist}`}
                disabled={busy.has(a.artist)}
                onclick={() => answer(hideArtist, a.artist)}>{m.lost_hide()}</Button
              >
              <Button
                variant="tonal"
                ariaLabel={`${m.lost_keep()} : ${a.artist}`}
                disabled={busy.has(a.artist)}
                onclick={() => answer(keepArtist, a.artist)}>{m.lost_keep()}</Button
              >
            </span>
          </li>
        {/each}
      </ul>
    </div>
  {:else}
    <Empty>{m.lost_none()}</Empty>
  {/if}
</div>

<style>
  .mtrl-list__headline {
    display: block;
  }
  .actions {
    gap: var(--mtrl-space-100);
  }
  /* In a compact window the buttons go under the name. */
  @media (max-width: 599px) {
    .mtrl-list__item {
      flex-wrap: wrap;
    }
    .mtrl-list__text {
      flex: 1 1 calc(100% - 56px);
    }
    .actions {
      width: 100%;
      justify-content: end;
    }
  }
</style>
