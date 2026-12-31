<!--
  The frame of every screen. Compact window: an app bar (the screen's name, the search, the account) over the page
  and the sections in a navigation bar at its foot. Wider: a navigation rail beside the page, with the search first,
  then the sections, and the account at its foot.
-->
<script lang="ts">
  import { AppBar, IconButton, Menu, MenuItem, NavigationBar, NavigationBarItem, NavigationRail, NavigationRailItem } from "material/svelte";
  import type { Snippet } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import type { Me } from "../../api/index.ts";
  import { authClient } from "../../auth/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Icon, iconMarkup } from "../../ui/kit/index.ts";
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
  import { ARTICLE_URL, type NavLink, sectionOf } from "./sections.ts";

  interface Props {
    viewer: Me | null;
    /** The viewer is the owner: their own sections show too. */
    owner: boolean;
    children: Snippet;
  }
  let { viewer, owner, children }: Props = $props();

  // Read once here: on the server the app bar draws its actions apart, where `page` cannot be read.
  const here = $derived(page.url);
  const current = $derived(sectionOf(here.pathname));

  const links: NavLink[] = $derived([
    { section: "home", href: homePath(), label: m.nav_home(), icon: "home" },
    { section: "explorer", href: explorerPath(), label: m.nav_explore(), icon: "explore" },
    { section: "retrospective", href: retrospectivePath(), label: m.nav_retro(), short: m.nav_retro_short(), icon: "year" },
    { section: "history", href: historyPath(), label: m.nav_history(), icon: "history" },
    { section: "favourites", href: favouritesPath(), label: m.nav_favourites(), icon: "heart" },
  ]);
  /** What the account's menu leads to, beside the sections. */
  const others = $derived({
    lost: { href: lostPath(), label: m.lost_title() },
    settings: { href: settingsPath(), label: m.nav_settings() },
    search: { href: searchPath(), label: m.search_title() },
  });
  const title = $derived(
    links.find((l) => l.section === current)?.label ??
      (current && current in others ? others[current as keyof typeof others].label : "Apollon"),
  );

  async function account(value: string) {
    if (value === "settings" || value === "lost") await goto(others[value].href);
    if (value === "signout") {
      await authClient.signOut();
      await goto(homePath(), { refreshAll: true });
    }
  }
  const signIn = $derived(`/login?redirect=${encodeURIComponent(here.pathname + here.search)}`);
</script>

{#snippet accountMenu(id: string, position: string)}
  <IconButton {id} icon={iconMarkup("user")} ariaLabel={viewer?.userName} />
  <Menu anchor={id} {position} onselect={(event: CustomEvent<{ value: string }>) => account(event.detail.value)}>
    {#if owner}<MenuItem value="lost" icon={iconMarkup("hourglass")}>{others.lost.label}</MenuItem>{/if}
    <MenuItem value="settings" icon={iconMarkup("settings")}>{others.settings.label}</MenuItem>
    <MenuItem value="signout" icon={iconMarkup("logout")}>{m.signout()}</MenuItem>
  </Menu>
{/snippet}

<div class="frame">
  <div class="rail">
    <div class="sections">
      <NavigationRail value={current ?? ""} noToggle ariaLabel={m.nav_label()}>
        <NavigationRailItem value="search" href={searchPath()} icon={iconMarkup("search")}>{m.nav_search()}</NavigationRailItem>
        {#each links as link (link.section)}
          <NavigationRailItem
            value={link.section}
            href={link.href}
            icon={iconMarkup(link.icon)}
            selectedIcon={iconMarkup(link.icon, true)}>{link.short ?? link.label}</NavigationRailItem
          >
        {/each}
      </NavigationRail>
    </div>
    {#if viewer}
      {@render accountMenu("account-rail", "top-start")}
    {:else}
      <a class="sign-in" href={signIn}>
        <Icon name="user" /><span class="mtrl-label-medium">{m.signin_submit()}</span>
      </a>
    {/if}
  </div>

  <div class="body">
    <AppBar headline={title} ariaLabel={title}>
      {#snippet trailing()}
        <IconButton icon={iconMarkup("search")} ariaLabel={m.nav_search()} onclick={() => goto(searchPath())} />
        {#if viewer}{@render accountMenu("account", "bottom-end")}
        {:else}<IconButton icon={iconMarkup("user")} ariaLabel={m.signin_submit()} onclick={() => goto(signIn)} />{/if}
      {/snippet}
    </AppBar>
    <h1 class="visually-hidden">{title}</h1>

    <main>
      {@render children()}
      <footer class="mtrl-body-small quiet">
        {m.nav_about()}
        <a class="link" href={ARTICLE_URL} target="_blank" rel="noreferrer">{m.nav_article()}</a>
      </footer>
    </main>
  </div>

  <div class="bar">
    <NavigationBar value={current ?? ""} ariaLabel={m.nav_label()}>
      {#each links as link (link.section)}
        <NavigationBarItem
          value={link.section}
          href={link.href}
          icon={iconMarkup(link.icon)}
          selectedIcon={iconMarkup(link.icon, true)}>{link.short ?? link.label}</NavigationBarItem
        >
      {/each}
    </NavigationBar>
  </div>
</div>

<style>
  .rail {
    display: none;
  }
  .body {
    --mtrl-top-app-bar-position: sticky;
    min-width: 0;
  }
  main {
    max-width: var(--content-max);
    margin: 0 auto;
    padding-bottom: calc(80px + env(safe-area-inset-bottom));
  }
  footer {
    padding: var(--mtrl-space-600) var(--page-x) var(--mtrl-space-300);
  }
  h1 {
    display: none;
  }
  .bar {
    position: fixed;
    z-index: 40;
    right: 0;
    bottom: 0;
    left: 0;
  }
  /* From a medium window up, the rail takes over from the bar. */
  @media (min-width: 600px) {
    .frame {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
    }
    .rail {
      position: sticky;
      top: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      width: 96px;
      height: 100dvh;
      padding-bottom: var(--mtrl-space-200);
    }
    .sections {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      scrollbar-width: none;
    }
    .sign-in {
      display: grid;
      flex: none;
      justify-items: center;
      gap: var(--mtrl-space-50);
      padding: var(--mtrl-space-100) 0;
      color: var(--mtrl-sys-color-on-surface-variant);
      text-align: center;
    }
    /* The rail names the screen: the app bar would only repeat it. */
    .body > :global(m-app-bar) {
      display: none;
    }
    h1 {
      display: block;
    }
    .bar {
      display: none;
    }
    main {
      padding-bottom: 0;
    }
  }
</style>
