<!--
  The frame of every screen: one bar across the top, the page in a centred column under it, a quiet foot.
  On a computer the bar holds the name, the sections, the search and the account. On a phone: the mark
  (or back), with everything else in its burger menu.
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
  <header class="topbar">
    <div class="bar">
      {#if showBack}
        <button type="button" class="phone-only icon-button" aria-label={m.nav_back()} onclick={() => history.back()}>
          <Icon name="back" size={24} />
        </button>
      {:else}
        <a class="phone-only mark" href={homePath()} aria-label="Apollon"><img src="/favicon.svg" alt="" width="26" height="26" /></a>
      {/if}
      <a class="brand wide" href={homePath()}>Apollon</a>
      <nav class="wide" aria-label={m.nav_label()}>
        {#each [...main, ...library] as link (link.section)}
          <a href={link.href} aria-current={current === link.section ? "page" : undefined}>{link.label}</a>
        {/each}
      </nav>
      <span class="search wide"><SearchField /></span>
      <span class="account wide">
        {#if viewer}
          <Menu onAction={account}>
            <MenuTrigger class="who" aria-label={viewer.userName}>
              <span class="avatar">{viewer.userName.charAt(0).toUpperCase()}</span>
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
      </span>
      <span class="phone-only burger">
        <MobileMenu
          {main}
          {library}
          {current}
          {viewer}
          {signIn}
          onsignout={() => account("signout")}
        />
      </span>
    </div>
  </header>

  <main>
    {@render children()}
  </main>

  <footer class="wide">
    <p>
      {m.nav_about()}
      <a href={ARTICLE_URL} target="_blank" rel="noreferrer">{m.nav_article()}</a>
    </p>
  </footer>
</div>

<style>
  .frame {
    display: flex;
    flex-direction: column;
    min-height: 100dvh;
    background: var(--bg);
  }
  .topbar {
    position: sticky;
    z-index: 10;
    top: 0;
    background: var(--bg-veil);
    backdrop-filter: blur(16px);
  }
  .bar,
  main,
  footer {
    width: 100%;
    max-width: var(--content-max);
    margin: 0 auto;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    height: var(--topbar);
    padding: 0 var(--page-x);
  }
  .wide {
    display: none;
  }
  .burger {
    margin-left: auto;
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
  .mark {
    display: grid;
    place-items: center;
    height: 44px;
  }
  main {
    flex: 1;
    padding-bottom: calc(var(--space-7) + env(safe-area-inset-bottom));
  }
  @media (min-width: 1024px) {
    .phone-only {
      display: none;
    }
    .bar {
      gap: var(--space-6);
    }
    .brand.wide {
      display: block;
      font-size: var(--text-lead);
      font-weight: 800;
      letter-spacing: -0.04em;
    }
    nav.wide {
      display: flex;
      flex: 1;
      gap: var(--space-5);
      min-width: 0;
    }
    /* The sections as plain words: grey, the current one in ink. */
    nav a {
      color: var(--muted);
      font-size: var(--text-m);
      font-weight: 500;
      white-space: nowrap;
      transition: color 120ms;
    }
    nav a:hover,
    nav a[aria-current="page"] {
      color: var(--ink);
    }
    .search.wide {
      display: block;
      flex: 0 1 240px;
      min-width: 160px;
    }
    .account.wide {
      display: flex;
      flex: none;
    }
    .account :global(.who) {
      display: grid;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: var(--raised);
      color: var(--ink);
      font-size: var(--text-m);
      font-weight: 700;
      transition: background-color 120ms;
    }
    .account :global(.who:hover .avatar),
    .account :global(.who[aria-expanded="true"] .avatar) {
      background: var(--overlay);
    }
    .signin {
      display: inline-flex;
      align-items: center;
      height: 34px;
      padding: 0 var(--space-4);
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
    /* What this site is: one quiet line under every page. */
    footer.wide {
      display: block;
      padding: var(--space-5) var(--page-x) var(--space-6);
      color: var(--faint);
      font-size: var(--text-s);
    }
    footer a {
      margin-left: var(--space-2);
      color: var(--muted);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    footer a:hover {
      color: var(--ink);
    }
  }
</style>
