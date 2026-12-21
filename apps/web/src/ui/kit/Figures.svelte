<!--
  Figures side by side, every one built the same way: the value, its label under it, then one grey line
  (a change against the year before, or a note). Thin rules between them; they wrap on a phone.
  `lead` is one bigger figure on top, for the number that matters most.
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Figure } from "./items.ts";

  let { figures, lead }: { figures: Figure[]; lead?: Figure } = $props();
</script>

{#snippet figure(f: Figure, big: boolean)}
  <svelte:element this={f.href ? "a" : "div"} href={f.href} class={["figure", { big }]}>
    <span class="value">
      {#if f.lookup}<span class="photo"><Cover small round lookup={f.lookup} /></span>{/if}
      <span class="num text">{f.value}</span>
    </span>
    <span class="label">{f.label}</span>
    {#if f.change}
      <span class="grey num">{f.change.text} {f.change.against}</span>
    {:else if f.note}
      <span class="grey num">{f.note}</span>
    {/if}
  </svelte:element>
{/snippet}

<div class="figures">
  {#if lead}{@render figure(lead, true)}{/if}
  {#if figures.length > 0}
    <div class="row">
      {#each figures as f (f.label)}{@render figure(f, false)}{/each}
    </div>
  {/if}
</div>

<style>
  .figures {
    display: grid;
    gap: var(--space-5);
  }
  .row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4) 0;
  }
  .figure {
    display: grid;
    align-content: start;
    gap: 4px;
    min-width: 0;
    max-width: 320px;
    padding: 0 40px;
    border-left: 1px solid var(--line);
  }
  .row > .figure:first-child,
  .big {
    padding-left: 0;
    border-left: 0;
  }
  .big {
    max-width: none;
  }
  .big .text {
    overflow: visible;
    white-space: normal;
  }
  a.figure:hover .text {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .value {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
  }
  .photo {
    width: 28px;
    flex: none;
  }
  .text {
    overflow: hidden;
    font-size: var(--text-figure);
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 1.2;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .big .text {
    font-size: var(--text-hero);
    font-weight: 700;
    letter-spacing: -0.035em;
    line-height: 1.05;
  }
  .label {
    color: var(--muted);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .grey {
    color: var(--faint);
    font-size: var(--text-s);
  }
  /* On a phone two per line: the rule starts each odd one. */
  @media (max-width: 599px) {
    .row {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .row > .figure {
      padding: 0 var(--space-4);
    }
    .row > .figure:nth-child(odd) {
      padding-left: 0;
      border-left: 0;
    }
  }
</style>
