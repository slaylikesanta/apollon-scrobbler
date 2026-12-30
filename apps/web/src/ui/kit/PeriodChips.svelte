<!--
  The period a screen is about, as Material's filter chips above what they change: the periods up to today, one
  chip each, then one chip for a past year, which opens the list of years and shows the one chosen. Each leads to
  the screen's address for that period.
-->
<script lang="ts">
  import { Menu, MenuItem } from "material/svelte";
  import { goto } from "$app/navigation";
  import { m } from "../../paraglide/messages.js";
  import Icon from "./Icon.svelte";
  import { iconMarkup } from "./icons.ts";

  interface Props {
    value: string;
    options: { value: string; label: string }[];
    /** Past years to choose from; without them, no chip for a year. */
    years?: number[];
    href: (value: string) => string;
  }
  let { value, options, years = [], href }: Props = $props();

  const id = $props.id();
  const year = $derived(years.find((y) => String(y) === value));
  function choose(next: string) {
    if (next !== value) void goto(href(next), { reset: false });
  }

  /** The chosen chip in sight, when the line is longer than the window. */
  function showChosen(line: HTMLElement) {
    void value;
    const chip = line.querySelector<HTMLElement>(".mtrl-chip--selected");
    if (chip) line.scrollLeft = chip.offsetLeft - line.offsetLeft - (line.clientWidth - chip.offsetWidth) / 2;
  }
</script>

{#snippet check()}
  <span class="mtrl-chip__checkmark"><Icon name="check" size={18} /></span>
{/snippet}

<nav aria-label={m.period_label()} {@attach showChosen}>
  {#each options as option (option.value)}
    {@const current = option.value === value}
    <span class={["mtrl-chip mtrl-chip--filter", { "mtrl-chip--selected mtrl-chip--leading": current }]}>
      <a
        class="mtrl-chip__action"
        href={href(option.value)}
        aria-current={current ? "true" : undefined}
        data-sveltekit-reset="false"
      >
        {#if current}{@render check()}{/if}
        <span class="mtrl-chip__label">{option.label}</span>
      </a>
    </span>
  {/each}
  {#if years.length > 0}
    <span class={["mtrl-chip mtrl-chip--filter mtrl-chip--trailing", { "mtrl-chip--selected mtrl-chip--leading": year }]}>
      <button type="button" class="mtrl-chip__action" id="{id}-years" aria-haspopup="menu">
        {#if year}{@render check()}{/if}
        <span class="mtrl-chip__label">{year ?? m.period_by_year()}</span>
        <span class="mtrl-chip__trailing-icon"><Icon name="dropdown" size={18} /></span>
      </button>
    </span>
    <Menu
      anchor="{id}-years"
      position="bottom-start"
      ariaLabel={m.period_by_year()}
      onselect={(event: CustomEvent<{ value: string }>) => choose(event.detail.value)}
    >
      {#each years as y (y)}
        <MenuItem value={String(y)} trailingIcon={y === year ? iconMarkup("check") : undefined}>{y}</MenuItem>
      {/each}
    </Menu>
  {/if}
</nav>

<style>
  /* One line that scrolls to the window's edges when compact; the padding leaves room for the focus ring. */
  nav {
    display: flex;
    gap: var(--mtrl-space-100);
    margin: 0 calc(-1 * var(--page-x));
    padding: var(--mtrl-space-100) var(--page-x);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .mtrl-chip {
    flex: none;
  }
  a {
    text-decoration: none;
  }
</style>
