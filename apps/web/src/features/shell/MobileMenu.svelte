<!--
  The whole navigation on a phone: a burger in the top bar opens it over the screen. The way to the search first (its field is on that page, where typing keeps the focus), then
  the sections as large words (the current one in ink), what the site is and the account at the foot. A modal
  dialog, so focus, Escape and the inert page behind come from the browser.
-->
<script lang="ts">
  import { MediaQuery } from "svelte/reactivity";
  import { beforeNavigate } from "$app/navigation";
  import type { Me } from "../../api/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Icon } from "../../ui/kit/index.ts";
  import { homePath, searchPath, settingsPath } from "../paths/index.ts";
  import { ARTICLE_URL, type NavLink, type Section } from "./sections.ts";

  interface Props {
    main: NavLink[];
    library: NavLink[];
    current: Section | null;
    viewer: Me | null;
    signIn: string;
    onsignout: () => void;
  }
  let { main, library, current, viewer, signIn, onsignout }: Props = $props();

  let dialog: HTMLDialogElement | undefined = $state();
  let open = $state(false);
  const close = () => dialog?.close();

  // Any link closes it, the current page's own included.
  beforeNavigate(close);
  // The sidebar takes over on a wide screen: an open menu would leave the page inert behind nothing.
  const wide = new MediaQuery("min-width: 1024px", false);
  $effect(() => {
    if (wide.current) close();
  });
</script>

{#snippet row(link: NavLink)}
  <li><a href={link.href} aria-current={current === link.section ? "page" : undefined}>{link.label}</a></li>
{/snippet}

<button
  type="button"
  class="toggle"
  aria-label={m.nav_menu()}
  aria-haspopup="dialog"
  aria-expanded={open}
  onclick={() => {
    dialog?.showModal();
    // The browser would focus the first link (the name) and ring it: the menu itself takes the focus.
    dialog?.focus();
    open = true;
  }}
>
  <Icon name="menu" size={24} />
</button>

<dialog bind:this={dialog} tabindex="-1" aria-label={m.nav_menu()} onclose={() => (open = false)}>
  <div class="bar">
    <a class="brand" href={homePath()}>Apollon</a>
    <button type="button" class="toggle" aria-label={m.nav_menu_close()} onclick={close}>
      <Icon name="close" size={24} />
    </button>
  </div>
  <a class="search" href={searchPath()}><Icon name="search" size={18} />{m.search_placeholder()}</a>
  <nav aria-label={m.nav_label()}>
    <ul>
      {#each main as link (link.section)}{@render row(link)}{/each}
    </ul>
    <h2>{m.nav_library()}</h2>
    <ul>
      {#each library as link (link.section)}{@render row(link)}{/each}
    </ul>
  </nav>
  <footer>
    <p class="about">
      {m.nav_about()}
      <a href={ARTICLE_URL} target="_blank" rel="noreferrer">{m.nav_article()}</a>
    </p>
    <div class="account">
      {#if viewer}
        <span class="avatar">{viewer.userName.charAt(0).toUpperCase()}</span>
        <span class="who">{viewer.userName}</span>
        <a class="quiet" href={settingsPath()}>{m.nav_settings()}</a>
        <button
          type="button"
          class="quiet"
          onclick={() => {
            close();
            onsignout();
          }}
        >
          {m.signout()}
        </button>
      {:else}
        <a class="signin" href={signIn}>{m.signin_submit()}</a>
      {/if}
    </div>
  </footer>
</dialog>

<style>
  .toggle {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin-right: -10px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
  }
  dialog {
    width: 100%;
    max-width: none;
    height: 100dvh;
    max-height: none;
    margin: 0;
    padding: 0 var(--page-x) calc(var(--space-5) + env(safe-area-inset-bottom));
    overflow-y: auto;
    overscroll-behavior: contain;
    border: 0;
    background: var(--bg);
    color: var(--ink);
  }
  /* Opening focuses the menu itself, not its first link: no ring around the name. */
  dialog:focus {
    outline: none;
  }
  dialog[open] {
    display: flex;
    flex-direction: column;
    animation: appear 140ms ease-out;
  }
  /* The page behind keeps its place while the menu scrolls. */
  :global(html:has(dialog[open])) {
    overflow: hidden;
  }
  @keyframes appear {
    from {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    dialog[open] {
      animation: none;
    }
  }
  /* The same bar as the page's: the name where it was, the close button where the burger was. */
  .bar {
    position: sticky;
    z-index: 1;
    top: 0;
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    height: var(--topbar);
    background: var(--bg);
  }
  .brand {
    font-size: var(--text-figure);
    font-weight: 800;
    letter-spacing: -0.04em;
  }
  .search {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-2);
    height: 44px;
    margin: var(--space-3) 0 var(--space-5);
    padding: 0 var(--space-4);
    border-radius: 999px;
    background: var(--raised);
    color: var(--muted);
    font-size: var(--text-input);
  }
  nav {
    padding-bottom: var(--space-6);
  }
  ul {
    display: grid;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  h2 {
    margin: var(--space-5) 0 var(--space-1);
    color: var(--faint);
    font-size: var(--text-s);
    font-weight: 400;
  }
  /* The sections as large words: grey, the current one in ink. */
  li a {
    display: flex;
    align-items: center;
    min-height: 48px;
    color: var(--faint);
    font-size: var(--text-page);
    font-weight: 700;
    letter-spacing: -0.03em;
    line-height: 1.1;
  }
  li a[aria-current="page"] {
    color: var(--ink);
  }
  footer {
    display: grid;
    gap: var(--space-4);
    margin-top: auto;
  }
  .about {
    color: var(--faint);
    font-size: var(--text-s);
    text-wrap: pretty;
  }
  .about a {
    color: var(--muted);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .account {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding-top: var(--space-4);
    border-top: 1px solid var(--line);
  }
  .avatar {
    display: grid;
    place-items: center;
    width: 36px;
    height: 36px;
    flex: none;
    border-radius: 50%;
    background: var(--overlay);
    font-size: var(--text-m);
    font-weight: 700;
  }
  .who {
    flex: 1;
    overflow: hidden;
    font-size: var(--text-l);
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .quiet {
    display: grid;
    place-items: center;
    height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--muted);
    font: inherit;
    font-size: var(--text-m);
    font-weight: 500;
  }
  .signin {
    display: grid;
    flex: 1;
    place-items: center;
    height: 48px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--on-ink);
    font-size: var(--text-l);
    font-weight: 600;
  }
</style>
