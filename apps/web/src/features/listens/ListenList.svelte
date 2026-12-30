<!--
  Listens as Material's segmented list, newest first: cover, title (to the explorer), artists (each to the explorer)
  and album, when, under it where it was played and what sent it ("YouTube Music · iPhone"), a heart when loved.
  The owner gets a menu on each row: love or unlove, make it the obsession, delete. One menu serves every row.
-->
<script lang="ts">
  import { Menu, MenuItem } from "material/svelte";
  import { tick } from "svelte";
  import type { Listen, Track } from "../../api/index.ts";
  import { formatListenedAt, formatTime } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover, youtubeId } from "../../ui/cover/index.ts";
  import { Icon, iconMarkup } from "../../ui/kit/index.ts";
  import { isLoved } from "../favourites/index.ts";
  import { explorerPath } from "../paths/index.ts";
  import { deleteListen, love, makeObsession, unlove } from "./actions.ts";
  import { creditParts } from "./credits.ts";
  import { listenSource } from "./source.ts";

  interface Props {
    listens: Listen[];
    nowPlaying?: Track | null;
    loved?: Set<string>;
    owner?: boolean;
    /** Hide the time (rows grouped under a day heading show the time only). */
    timeOnly?: boolean;
  }
  let {
    listens,
    nowPlaying = null,
    loved = new Set(),
    owner = false,
    timeOnly = false,
  }: Props = $props();

  const time = (l: Listen) => (timeOnly ? formatTime(l.listenedAt) : formatListenedAt(l.listenedAt));

  const id = $props.id();

  type MenuElement = HTMLElement & { anchor: HTMLElement | null; show: () => void };
  let menu: Menu | undefined = $state();
  /** The listen whose menu is open, or was last. */
  let chosen = $state.raw<Listen | null>(null);
  async function open(listen: Listen, button: HTMLElement) {
    const element = menu?.element as MenuElement | undefined;
    // The menu listens to the button it is anchored to: only another button has to call it.
    if (!element || element.anchor === button) return;
    chosen = listen;
    await tick();
    element.anchor = button;
    element.show();
  }
  function choose(value: string) {
    if (!chosen) return;
    if (value === "love") return love(chosen);
    if (value === "unlove") return unlove(chosen);
    if (value === "obsession") return makeObsession(chosen);
    if (value === "delete") return deleteListen(chosen);
  }
</script>

{#snippet artists(credit: string)}
  {#each creditParts(credit) as part, i (i)}
    {#if part.artist}<a href={explorerPath({ periode: "all_time", artiste: part.artist })}
        >{part.text}</a
      >{:else}{part.text}{/if}
  {/each}
{/snippet}

{#snippet row(t: Track, listen: Listen | null, label: string)}
  {@const source = listenSource(t.extra, m.source_import())}
  <a class="mtrl-list__action" href={explorerPath({ periode: "all_time", artiste: t.artist, titre: t.track })} aria-labelledby={label}></a>
  <span class="mtrl-list__leading mtrl-list__leading--image">
    <Cover
      small
      radius="0"
      mbid={t.mbids?.release}
      lookup={{ kind: "album", artist: t.artist, album: t.album, track: t.track }}
      youtube={youtubeId(t.extra?.origin_url)}
    />
  </span>
  <span class="mtrl-list__text">
    <span class="mtrl-list__headline" id={label}>{t.track}</span>
    <span class="mtrl-list__supporting">
      {@render artists(t.artist)}{#if t.album}{" · "}<a href={explorerPath({ periode: "all_time", artiste: t.artist, album: t.album })}>{t.album}</a>{/if}
    </span>
  </span>
  {#if isLoved(loved, t)}<span class="mtrl-list__trailing" title={m.loved()}><Icon name="heart" size={20} filled /></span>{/if}
  <span class="mtrl-list__trailing mtrl-list__trailing--text stamp num">
    <span>{listen ? time(listen) : m.now_playing()}</span>
    {#if source}
      <span class="mtrl-truncate" title={source.detail}>{[source.platform, source.sender].filter(Boolean).join(" · ")}</span>
    {/if}
  </span>
  {#if owner && listen}
    <button
      type="button"
      class="mtrl-icon-button mtrl-icon-button--standard mtrl-icon-button--round mtrl-icon-button--s"
      aria-label={m.listen_actions({ track: t.track })}
      aria-haspopup="menu"
      onclick={(event) => open(listen, event.currentTarget)}
    >
      <span class="mtrl-icon mtrl-icon-button__icon"><Icon name="more" /></span>
    </button>
  {/if}
{/snippet}

<div class="mtrl-list mtrl-list--segmented mtrl-list--tone-surface-container">
  <ol class="mtrl-list__content">
    {#if nowPlaying}
      <li class="mtrl-list__item mtrl-list__item--two-line mtrl-list__item--selected">{@render row(nowPlaying, null, `${id}-now`)}</li>
    {/if}
    {#each listens as listen, i (listen.id + listen.listenedAt)}
      <li class="mtrl-list__item mtrl-list__item--two-line">{@render row(listen, listen, `${id}-${i}`)}</li>
    {/each}
  </ol>
</div>
{#if owner}
  <Menu bind:this={menu} position="bottom-end" ariaLabel={m.listen_actions({ track: chosen?.track ?? "" })} onselect={(event: CustomEvent<{ value: string }>) => choose(event.detail.value)}>
    {#if chosen && isLoved(loved, chosen)}
      <MenuItem value="unlove" icon={iconMarkup("heart", true)}>{m.unlove()}</MenuItem>
    {:else}
      <MenuItem value="love" icon={iconMarkup("heart")}>{m.love()}</MenuItem>
    {/if}
    <MenuItem value="obsession" icon={iconMarkup("star")}>{m.obsession_make()}</MenuItem>
    <MenuItem divider />
    <MenuItem value="delete" icon={iconMarkup("delete")}>{m.listen_delete()}</MenuItem>
  </Menu>
{/if}

<style>
  .mtrl-list__headline {
    display: block;
  }
  .stamp {
    flex-direction: column;
    align-items: end;
    max-width: 38%;
  }
  .stamp > span {
    max-width: 100%;
  }
  button {
    margin-right: calc(-1 * var(--mtrl-space-100));
  }
</style>
