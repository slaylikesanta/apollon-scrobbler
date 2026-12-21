<!--
  The frame of every screen. On a computer: a narrow black sidebar (logo, sections) and a top bar
  (back and forward, search, account) over the page. On a phone: a small top bar and icon tabs at the bottom.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/svelte/menu";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { authClient } from "../../auth/index.ts";
  import type { Me } from "../../api/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Icon, type IconName } from "../../ui/kit/index.ts";
  import {
    explorerPath,
    favouritesPath,
    historyPath,
    homePath,
    retrospectivePath,
    searchPath,
    settingsPath,
  } from "../paths/index.ts";
  import SearchField from "./SearchField.svelte";
  import { type Section, sectionOf } from "./sections.ts";

  let { viewer, children }: { viewer: Me | null; children: Snippet } = $props();

  const current = $derived(sectionOf(page.url.pathname));

  interface Link {
    section: Section;
    href: string;
    label: string;
    icon: IconName;
  }
  const main: Link[] = $derived([
    { section: "home", href: homePath(), label: m.nav_home(), icon: "home" },
    { section: "explorer", href: explorerPath(), label: m.nav_explore(), icon: "explore" },
    { section: "retrospective", href: retrospectivePath(), label: m.nav_retro(), icon: "year" },
  ]);
  const library: Link[] = $derived([
    { section: "history", href: historyPath(), label: m.nav_history(), icon: "history" },
    { section: "favourites", href: favouritesPath(), label: m.nav_favourites(), icon: "heart" },
  ]);
  const tabs: Link[] = $derived([
    ...main.map((l) => (l.section === "retrospective" ? { ...l, label: m.nav_retro_short() } : l)),
    { section: "search", href: searchPath(), label: m.nav_search(), icon: "search" },
  ]);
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
        <a class="signin wide" href={signIn}>{m.signin_submit()}</a>
      {/if}
    </div>
  </aside>

  <header class="topbar">
    <span class="history-nav">
      <button type="button" aria-label={m.nav_back()} onclick={() => history.back()}><Icon name="back" size={18} /></button>
      <button type="button" aria-label={m.nav_forward()} onclick={() => history.forward()}><Icon name="chevron" size={18} /></button>
    </span>
    <a class="brand" href={homePath()}>Apollon</a>
    <span class="top-actions">
      <span class="search"><SearchField /></span>
      <a class="phone-only" href={historyPath()} aria-label={m.nav_history()}><Icon name="history" /></a>
      <a class="phone-only" href={favouritesPath()} aria-label={m.nav_favourites()}><Icon name="heart" /></a>
      {#if viewer}
        <a href={settingsPath()} aria-label={m.nav_settings()} class="avatar">{viewer.userName.charAt(0).toUpperCase()}</a>
      {:else}
        <a class="signin" href={signIn}>{m.signin_submit()}</a>
      {/if}
    </span>
  </header>

  <main>
    {@render children()}
  </main>

  <nav class="tabbar" aria-label={m.nav_label()}>
    {#each tabs as tab (tab.section)}
      <a href={tab.href} aria-current={current === tab.section ? "page" : undefined} aria-label={tab.label}>
        <Icon name={tab.icon} size={24} />
      </a>
    {/each}
  </nav>
</div>

<style>
  .frame {
    min-height: 100dvh;
    background: var(--bg);
  }
  .brand {
    font-size: var(--text-lead);
    font-weight: 800;
    letter-spacing: -0.04em;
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
    gap: var(--space-3);
    height: 52px;
    padding: 0 var(--page-x);
    background: rgb(0 0 0 / 92%);
  }
  .history-nav,
  .search {
    display: none;
  }
  .top-actions {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-left: auto;
    color: var(--muted);
  }
  .top-actions a:hover {
    color: var(--ink);
  }
  .avatar {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--hover);
    color: var(--ink);
    font-size: var(--text-m);
    font-weight: 700;
  }
  .signin {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    padding: 0 14px;
    border-radius: 999px;
    background: var(--ink);
    color: #000 !important;
    font-size: var(--text-m);
    font-weight: 600;
  }
  main {
    width: 100%;
    max-width: var(--content-max);
    padding-bottom: calc(var(--tabbar) + var(--space-6) + env(safe-area-inset-bottom));
  }
  .tabbar {
    position: fixed;
    z-index: 10;
    right: 0;
    bottom: 0;
    left: 0;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    height: calc(var(--tabbar) + env(safe-area-inset-bottom));
    padding-bottom: env(safe-area-inset-bottom);
    border-top: 1px solid var(--line);
    background: rgb(10 10 11 / 96%);
  }
  .tabbar a {
    display: grid;
    place-items: center;
    color: var(--faint);
  }
  .tabbar a[aria-current="page"] {
    color: var(--accent);
  }

  @media (min-width: 1024px) {
    .frame {
      display: grid;
      grid-template-columns: var(--sidebar) minmax(0, 1fr);
      grid-template-rows: auto 1fr;
    }
    aside {
      position: sticky;
      top: 0;
      grid-row: 1 / span 2;
      display: flex;
      flex-direction: column;
      gap: var(--space-5);
      height: 100dvh;
      padding: 18px 12px;
      border-right: 1px solid #161616;
    }
    aside .brand {
      padding: 0 10px;
      font-size: var(--text-lead);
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
      font-size: var(--text-label);
      font-weight: 600;
    }
    nav a {
      display: flex;
      align-items: center;
      gap: 10px;
      height: 34px;
      padding: 0 10px;
      border-radius: var(--radius-m);
      color: var(--muted);
      font-size: var(--text-m);
      font-weight: 500;
    }
    nav a:hover {
      color: var(--ink);
    }
    nav a[aria-current="page"] {
      background: var(--chip);
      color: var(--ink);
      font-weight: 600;
    }
    .topbar {
      height: 60px;
      padding: 0 var(--page-x) 0 calc(var(--page-x) - 6px);
      background: #000;
    }
    .topbar .brand,
    .phone-only,
    .tabbar {
      display: none;
    }
    .history-nav {
      display: flex;
      gap: var(--space-2);
    }
    .history-nav button {
      display: grid;
      place-items: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: var(--muted);
    }
    .history-nav button:last-child :global(svg) {
      rotate: 0deg;
    }
    .history-nav button:hover {
      background: var(--raised);
      color: var(--ink);
    }
    .search {
      display: block;
      width: 280px;
    }
    /* The account sits at the bottom of the sidebar; the top bar keeps only the search. */
    .top-actions .avatar,
    .top-actions .signin {
      display: none;
    }
    .account {
      margin-top: auto;
      padding-top: var(--space-3);
      border-top: 1px solid #161616;
    }
    .signin.wide {
      width: 100%;
      height: 40px;
      transition: background-color 120ms;
    }
    .signin.wide:hover {
      background: #e2e2e2;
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
      cursor: pointer;
    }
    .account :global(.who:hover),
    .account :global(.who[data-open]),
    .account :global(.who[aria-expanded="true"]) {
      background: var(--chip);
      color: var(--ink);
    }
    .who-name {
      flex: 1;
      overflow: hidden;
      color: var(--ink);
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    main {
      padding-bottom: var(--space-7);
    }
  }
</style>
