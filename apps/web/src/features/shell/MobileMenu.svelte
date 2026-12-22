<!--
  The whole navigation on a phone: a burger in the top bar opens it over the screen. It holds everything the
  sidebar does (search, sections, theme, account). A modal <dialog>, so focus, Escape and the
  inert page behind come from the browser.
-->
<script lang="ts">
  import { MediaQuery } from "svelte/reactivity";
  import { beforeNavigate } from "$app/navigation";
  import type { Me } from "../../api/index.ts";
  import { m } from "../../paraglide/messages.js";
  import { Icon } from "../../ui/kit/index.ts";
  import { homePath, searchPath, settingsPath } from "../paths/index.ts";
  import { ThemeIcon, useTheme } from "../theme/index.ts";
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

  const theme = useTheme();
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
  <li>
    <a href={link.href} aria-current={current === link.section ? "page" : undefined}>
      <Icon name={link.icon} size={22} />
      {link.label}
    </a>
  </li>
{/snippet}

<button
  type="button"
  class="toggle"
  aria-label={m.nav_menu()}
  aria-haspopup="dialog"
  aria-expanded={open}
  onclick={() => {
    dialog?.showModal();
    open = true;
  }}
>
  <Icon name="menu" size={24} />
</button>

<dialog bind:this={dialog} aria-label={m.nav_menu()} onclose={() => (open = false)}>
  <div class="bar">
    <a class="brand" href={homePath()}>Apollon</a>
    <button type="button" class="toggle" aria-label={m.nav_menu_close()} onclick={close}>
      <Icon name="close" size={24} />
    </button>
  </div>
  <nav aria-label={m.nav_label()}>
    <ul>
      {@render row({ section: "search", href: searchPath(), label: m.nav_search(), icon: "search" })}
      {#each main as link (link.section)}{@render row(link)}{/each}
    </ul>
    <h2>{m.nav_library()}</h2>
    <ul>
      {#each library as link (link.section)}{@render row(link)}{/each}
    </ul>
  </nav>
  <a class="article" href={ARTICLE_URL} target="_blank" rel="noreferrer">{m.nav_article()}</a>
  <div class="account">
    <button type="button" class="action" onclick={theme.flip}>
      <ThemeIcon size={22} />
      {m.theme_flip()}
    </button>
    {#if viewer}
      <span class="who">{viewer.userName}</span>
      <ul>
        {@render row({ section: "settings", href: settingsPath(), label: m.nav_settings(), icon: "settings" })}
        <li>
          <button
            type="button"
            class="action"
            onclick={() => {
              close();
              onsignout();
            }}
          >
            <Icon name="logout" size={22} />
            {m.signout()}
          </button>
        </li>
      </ul>
    {:else}
      <a class="signin" href={signIn}>{m.signin_submit()}</a>
    {/if}
  </div>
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
  /* The close button lands where the burger was. */
  .bar {
    position: sticky;
    top: 0;
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    height: 52px;
    background: var(--bg);
  }
  .brand {
    font-size: var(--text-lead);
    font-weight: 800;
    letter-spacing: -0.04em;
  }
  nav {
    padding: var(--space-2) 0 var(--space-5);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  h2 {
    margin: var(--space-5) 0 var(--space-2);
    color: var(--faint);
    font-size: var(--text-s);
    font-weight: 600;
  }
  li a,
  .action {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    width: 100%;
    height: 48px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--muted);
    font: inherit;
    font-size: var(--text-lead);
    font-weight: 600;
    text-align: left;
  }
  li a[aria-current="page"] {
    color: var(--ink);
  }
  li a[aria-current="page"] :global(svg) {
    color: var(--accent);
  }
  .article {
    align-self: flex-start;
    margin-bottom: var(--space-5);
    color: var(--muted);
    font-size: var(--text-m);
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .account {
    margin-top: auto;
    padding-top: var(--space-4);
    border-top: 1px solid var(--line);
  }
  .who {
    color: var(--faint);
    font-size: var(--text-s);
    font-weight: 600;
  }
  .signin {
    display: grid;
    margin-top: var(--space-3);
    place-items: center;
    height: 48px;
    border-radius: 999px;
    background: var(--ink);
    color: var(--on-ink);
    font-size: var(--text-l);
    font-weight: 600;
  }
</style>
