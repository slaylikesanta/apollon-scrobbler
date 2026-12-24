<!--
  Listens, newest first: cover, title (to the explorer), artists (each to the explorer), when, under it where it
  was played and what sent it ("YouTube Music · iPhone"), a heart when loved. The owner gets a menu on each row: love or unlove, make it the obsession, delete.
-->
<script lang="ts">
  import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/svelte/menu";
  import type { Listen, Track } from "../../api/index.ts";
  import { formatListenedAt, formatTime } from "../../lib/format/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Cover, youtubeId } from "../../ui/cover/index.ts";
  import { Icon } from "../../ui/kit/index.ts";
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
    /** An album column on wide screens (the history table). */
    albums?: boolean;
  }
  let {
    listens,
    nowPlaying = null,
    loved = new Set(),
    owner = false,
    timeOnly = false,
    albums = false,
  }: Props = $props();

  const time = (l: Listen) => (timeOnly ? formatTime(l.listenedAt) : formatListenedAt(l.listenedAt));

  function choose(listen: Listen, value: string) {
    if (value === "love") return love(listen);
    if (value === "unlove") return unlove(listen);
    if (value === "obsession") return makeObsession(listen);
    if (value === "delete") return deleteListen(listen);
  }
</script>

{#snippet artists(credit: string)}
  {#each creditParts(credit) as part, i (i)}
    {#if part.artist}<a href={explorerPath({ periode: "all_time", artiste: part.artist })}
        >{part.text}</a
      >{:else}{part.text}{/if}
  {/each}
{/snippet}

{#snippet row(t: Track, listen: Listen | null)}
  {@const source = listenSource(t.extra, m.source_import())}
  <span class="art">
    <Cover
      small
      mbid={t.mbids?.release}
      lookup={{ kind: "album", artist: t.artist, album: t.album, track: t.track }}
      youtube={youtubeId(t.extra?.origin_url)}
    />
  </span>
  <span class="text">
    <a class="title" href={explorerPath({ periode: "all_time", artiste: t.artist, titre: t.track })}
      >{t.track}</a
    >
    <span class="sub">{@render artists(t.artist)}</span>
  </span>
  {#if albums}
    <span class="album">
      {#if t.album}<a href={explorerPath({ periode: "all_time", artiste: t.artist, album: t.album })}>{t.album}</a>{/if}
    </span>
  {/if}
  <span class="end">
    {#if isLoved(loved, t)}<span class="heart" title={m.loved()}><Icon name="heart" size={16} filled /></span>{/if}
    <span class="stamp">
      {#if listen}
        <span class="when num">{time(listen)}</span>
      {:else}
        <span class="live"><span class="dot"></span>{m.now_playing()}</span>
      {/if}
      {#if source}
        <span class="source" title={source.detail}
          >{[source.platform, source.sender].filter(Boolean).join(" · ")}</span
        >
      {/if}
    </span>
    {#if owner && listen}
      <Menu onAction={(value: string) => choose(listen, value)}>
        <MenuTrigger aria-label={m.listen_actions({ track: t.track })} class="more">
          <Icon name="more" size={18} />
        </MenuTrigger>
        <MenuContent align="end">
          {#if isLoved(loved, t)}
            <MenuItem value="unlove">{m.unlove()}</MenuItem>
          {:else}
            <MenuItem value="love">{m.love()}</MenuItem>
          {/if}
          <MenuItem value="obsession">{m.obsession_make()}</MenuItem>
          <MenuSeparator />
          <MenuItem value="delete" data-name="danger">{m.listen_delete()}</MenuItem>
        </MenuContent>
      </Menu>
    {/if}
  </span>
{/snippet}

<ol class={{ albums }}>
  {#if nowPlaying}
    <li class="playing">{@render row(nowPlaying, null)}</li>
  {/if}
  {#each listens as listen (listen.id + listen.listenedAt)}
    <li>{@render row(listen, listen)}</li>
  {/each}
</ol>

<style>
  ol {
    display: grid;
    margin: 0 calc(-1 * var(--space-2));
    padding: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 40px minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-3);
    min-height: 60px;
    padding: 0 var(--space-2);
    border-radius: var(--radius-m);
  }
  li:hover {
    background: var(--row-hover);
  }
  .album {
    display: none;
  }
  @media (min-width: 900px) {
    .albums li {
      grid-template-columns: 40px minmax(0, 1fr) minmax(0, 0.8fr) 200px;
    }
    .album {
      display: block;
      overflow: hidden;
      color: var(--ink-soft);
      font-size: var(--text-m);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .album a:hover {
      text-decoration: underline;
    }
  }
  .art {
    width: 40px;
  }
  .text {
    display: grid;
    min-width: 0;
  }
  .title,
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .title {
    font-size: var(--text-l);
    font-weight: 600;
  }
  .sub {
    font-size: var(--text-s);
    color: var(--muted);
  }
  .title:hover,
  .sub a:hover {
    color: var(--ink);
    text-decoration: underline;
  }
  .end {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: var(--space-2);
  }
  .heart {
    display: flex;
    color: var(--accent);
  }
  .stamp {
    display: grid;
    justify-items: end;
    min-width: 44px;
  }
  .source {
    overflow: hidden;
    max-width: 150px;
    color: var(--faint);
    font-size: var(--text-label);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .when {
    font-size: var(--text-m);
    color: var(--muted);
    text-align: right;
    white-space: nowrap;
  }
  .live {
    display: flex;
    align-items: center;
    gap: 6px;
    color: var(--accent);
    font-size: var(--text-s);
    font-weight: 600;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    animation: pulse 1.4s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
  .end :global(.more) {
    display: flex;
    padding: 6px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--faint);
  }
  .end :global(.more:hover),
  .end :global(.more[data-open]),
  .end :global(.more[aria-expanded="true"]) {
    background: var(--chip-hover);
    color: var(--ink);
  }
</style>
