<!--
  The frame of every screen. On a computer: a sidebar (name, search, sections, account) beside the page, in one
  centred column. On a phone: a top bar (the name or back, the search, the burger), everything else in the menu.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/svelte/menu";
  import { afterNavigate, goto } from "$app/navigation";
  import { page } from "$app/state";
  import { authClient } from "../../auth/index.ts";
  import type { Me } from "../../api/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Icon } from "../../ui/kit/index.ts";
  import {
    explorerPath,
    favouritesPath,
    historyPath,
    homePath,
    lostPath,
    retrospectivePath,
    searchPath,
    settingsPath,
  } from "../paths/index.ts";
  import MobileMenu from "./MobileMenu.svelte";
  import SearchField from "./SearchField.svelte";
  import { ARTICLE_URL, type NavLink, sectionOf } from "./sections.ts";

  interface Props {
    viewer: Me | null;
    children: Snippet;
  }
  let { viewer, children }: Props = $props();

  const current = $derived(sectionOf(page.url.pathname));

  const main: NavLink[] = $derived([
    { section: "home", href: homePath(), label: m.nav_home(), icon: "home" },
    { section: "explorer", href: explorerPath(), label: m.nav_explore(), icon: "explore" },
    { section: "retrospective", href: retrospectivePath(), label: m.nav_retro(), icon: "year" },
  ]);
  const library: NavLink[] = $derived([
    { section: "history", href: historyPath(), label: m.nav_history(), icon: "history" },
    { section: "favourites", href: favouritesPath(), label: m.nav_favourites(), icon: "heart" },
    { section: "lost", href: lostPath(), label: m.lost_title(), icon: "hourglass" },
  ]);
  // On a phone the top bar offers back once the visitor has moved inside the app, except on a section's own page:
  // count the entries pushed since the app opened (a back or forward moves by its delta).
  let depth = $state(0);
  afterNavigate((nav) => {
    if (nav.type === "enter") depth = 0;
    else if (nav.type === "popstate") depth = Math.max(0, depth + (nav.delta ?? 0));
    else if (nav.type === "link" || nav.type === "goto") depth += 1;
  });
  const canGoBack = $derived(depth > 0);
  const onSectionRoot = $derived(
    page.url.search === "" &&
      [...main.map((l) => l.href), ...library.map((l) => l.href)].includes(page.url.pathname),
  );
  const showBack = $derived(canGoBack && !onSectionRoot);
  async function account(value: string) {
    if (value === "settings") await goto(settingsPath());
    if (value === "signout") {
      await authClient.signOut();
      await goto(homePath(), { refreshAll: true });
    }
  }
  const signIn = $derived(`/connexion?redirect=${encodeURIComponent(page.url.pathname + page.url.search)}`);
</script>

<div class="frame">
  <aside>
    <a class="brand" href={homePath()}>Apollon</a>
    <div class="search"><SearchField /></div>
    <nav aria-label={m.nav_label()}>
      {#each [main, library] as group, g (g)}
        {#if g === 1}<span class="group-label">{m.nav_library()}</span>{/if}
        <ul>
          {#each group as link (link.section)}
            <li>
              <a href={link.href} aria-current={current === link.section ? "page" : undefined}>
                <Icon name={link.icon} size={17} />
                {link.label}
              </a>
            </li>
          {/each}
        </ul>
      {/each}
    </nav>
    <p class="about">
      {m.nav_about()}
      <a href={ARTICLE_URL} target="_blank" rel="noreferrer">{m.nav_article()}</a>
    </p>
    <div class="account">
      {#if viewer}
        <Menu onAction={account}>
          <MenuTrigger class="who">
            <span class="avatar">{viewer.userName.charAt(0).toUpperCase()}</span>
            <span class="who-name">{viewer.userName}</span>
            <Icon name="more" size={16} />
          </MenuTrigger>
          <MenuContent>
            <MenuItem value="settings">{m.nav_settings()}</MenuItem>
            <MenuSeparator />
            <MenuItem value="signout">{m.signout()}</MenuItem>
          </MenuContent>
        </Menu>
      {:else}
        <a class="signin" href={signIn}>{m.signin_submit()}</a>
      {/if}
    </div>
  </aside>

  <header class="topbar">
    {#if showBack}
      <button type="button" class="icon-button" aria-label={m.nav_back()} onclick={() => history.back()}>
        <Icon name="back" size={24} />
      </button>
    {:else}
      <a class="brand" href={homePath()}>Apollon</a>
    {/if}
    <a class="icon-link" href={searchPath()} aria-label={m.nav_search()} aria-current={current === "search" ? "page" : undefined}>
      <Icon name="search" size={22} />
    </a>
    <span class="burger">
      <MobileMenu
        {main}
        {library}
        {current}
        {viewer}
        {signIn}
        onsignout={() => account("signout")}
      />
    </span>
  </header>

  <main>
    {@render children()}
  </main>
</div>

<style>
  .frame {
    min-height: 100dvh;
    background: var(--bg);
  }
  aside {
    display: none;
  }
  .topbar {
    position: sticky;
    z-index: 10;
    top: 0;
    display: flex;
    align-items: center;
    height: var(--topbar);
    padding: 0 var(--page-x);
    background: var(--bg-veil);
    backdrop-filter: blur(16px);
  }
  .brand {
    font-size: var(--text-figure);
    font-weight: 800;
    letter-spacing: -0.04em;
  }
  .icon-link {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin-left: auto;
    color: var(--ink);
  }
  .icon-link[aria-current="page"] {
    color: var(--accent);
  }
  .icon-button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    margin-left: -10px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ink);
  }
  main {
    width: 100%;
    max-width: var(--content-max);
    margin: 0 auto;
    padding-bottom: calc(var(--space-7) + env(safe-area-inset-bottom));
  }
  @media (min-width: 1024px) {
    .frame {
      display: grid;
      grid-template-columns: var(--sidebar) minmax(0, 1fr);
    }
    .topbar {
      display: none;
    }
    aside {
      position: sticky;
      top: 0;
      display: flex;
      flex-direction: column;
      gap: var(--space-5);
      height: 100dvh;
      padding: var(--space-5) var(--space-3) var(--space-3);
      background: var(--surface);
    }
    .brand {
      padding: 0 10px;
    }
    /* On a short window the links scroll between the search and the account. */
    nav {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      scrollbar-width: none;
    }
    nav ul {
      display: grid;
      gap: 2px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .group-label {
      display: block;
      margin: var(--space-5) 0 var(--space-2);
      padding: 0 10px;
      color: var(--faint);
      font-size: var(--text-s);
    }
    nav a {
      display: flex;
      align-items: center;
      gap: 10px;
      height: 36px;
      padding: 0 10px;
      border-radius: var(--radius-m);
      color: var(--muted);
      font-size: var(--text-m);
      font-weight: 500;
      transition:
        background-color 120ms,
        color 120ms;
    }
    nav a:hover {
      color: var(--ink);
    }
    nav a[aria-current="page"] {
      background: var(--raised);
      color: var(--ink);
      font-weight: 600;
    }
    /* What this site is: a quiet line, above the account. */
    .about {
      padding: 0 10px;
      color: var(--faint);
      font-size: var(--text-s);
      text-wrap: pretty;
    }
    .about a {
      display: block;
      width: fit-content;
      margin-top: 4px;
      color: var(--muted);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    .about a:hover {
      color: var(--ink);
    }
    .account {
      padding-top: var(--space-3);
      border-top: 1px solid var(--line);
    }
    .signin {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 40px;
      border-radius: 999px;
      background: var(--ink);
      color: var(--on-ink);
      font-size: var(--text-m);
      font-weight: 600;
      transition: background-color 120ms;
    }
    .signin:hover {
      background: var(--ink-hover);
    }
    .account :global(.who) {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      height: 48px;
      padding: 0 10px;
      border: 0;
      border-radius: var(--radius-m);
      background: transparent;
      color: var(--muted);
      font: inherit;
      font-size: var(--text-m);
      text-align: left;
    }
    .account :global(.who:hover),
    .account :global(.who[data-open]),
    .account :global(.who[aria-expanded="true"]) {
      background: var(--raised);
      color: var(--ink);
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      flex: none;
      border-radius: 50%;
      background: var(--overlay);
      color: var(--ink);
      font-size: var(--text-m);
      font-weight: 700;
    }
    .who-name {
      flex: 1;
      overflow: hidden;
      color: var(--ink);
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
</style>
