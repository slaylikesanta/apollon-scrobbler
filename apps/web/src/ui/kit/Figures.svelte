<!--
  Figures in equal columns across the width, every one built the same way and on the same lines: a
  small uppercase label, the value, then one grey line (a change against the year before, or a note).
  An artist's photo sits small before its name without changing the line. Two per line on a phone.
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Figure } from "./items.ts";

  let { figures }: { figures: Figure[] } = $props();
  // Keep the grey line's room in every column when any figure has one, so all values share a line.
  const notes = $derived(figures.some((f) => f.change || f.note));
</script>

<div class="figures" style:--count={figures.length}>
  {#each figures as f (f.label)}
    <svelte:element this={f.href ? "a" : "div"} href={f.href} class="figure">
      <span class="label">{f.label}</span>
      <span class="value">
        {#if f.lookup}<span class="photo"><Cover small round lookup={f.lookup} /></span>{/if}
        <span class="num text">{f.value}</span>
      </span>
      {#if f.change}
        <span class="grey num">{f.change.text} {f.change.against}</span>
      {:else if f.note}
        <span class="grey num">{f.note}</span>
      {:else if notes}
        <span class="grey" aria-hidden="true">&nbsp;</span>
      {/if}
    </svelte:element>
  {/each}
</div>

<style>
  .figures {
    display: grid;
    grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    gap: var(--space-5) 0;
  }
  .figure {
    display: grid;
    grid-template-rows: auto 24px auto;
    align-content: start;
    gap: 6px;
    min-width: 0;
    padding: 0 var(--space-5);
    border-left: 1px solid var(--line);
  }
  .figure:first-child {
    padding-left: 0;
    border-left: 0;
  }
  a.figure:hover .text {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .label {
    overflow: hidden;
    color: var(--muted);
    font-size: var(--text-label);
    font-weight: 600;
    letter-spacing: 0.08em;
    text-overflow: ellipsis;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .value {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    min-width: 0;
    height: 24px;
  }
  .photo {
    width: 22px;
    flex: none;
  }
  .text {
    overflow: hidden;
    font-size: var(--text-figure);
    font-weight: 600;
    letter-spacing: -0.02em;
    line-height: 24px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .grey {
    overflow: hidden;
    color: var(--faint);
    font-size: var(--text-s);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* On a phone two per line: the rule starts each even one. */
  @media (max-width: 699px) {
    .figures {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .figure {
      padding: 0 var(--space-4);
    }
    .figure:nth-child(odd) {
      padding-left: 0;
      border-left: 0;
    }
    /* A narrow column: the note takes a second line rather than losing its end. */
    .grey {
      white-space: normal;
      text-wrap: balance;
    }
  }
</style>
