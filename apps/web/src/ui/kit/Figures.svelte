<!--
  Figures as filled cards in equal columns, two per line on a compact window: a label, the value, then a line
  under it (a change against the year before, or a note).
-->
<script lang="ts">
  import { Cover } from "../cover/index.ts";
  import type { Figure } from "./items.ts";

  let { figures }: { figures: Figure[] } = $props();
</script>

<ul style:--count={figures.length}>
  {#each figures as f (f.label)}
    <li class={["mtrl-card mtrl-card--filled", { "mtrl-card--interactive mtrl-card--link": f.href }]}>
      {#if f.href}<a class="mtrl-card__link" href={f.href} aria-label="{f.label} : {f.value}"></a>{/if}
      <span class="mtrl-label-large quiet mtrl-truncate">{f.label}</span>
      <span class="value">
        {#if f.lookup}<span class="photo"><Cover small round lookup={f.lookup} /></span>{/if}
        <span class="mtrl-headline-small num mtrl-truncate-2">{f.value}</span>
      </span>
      {#if f.change}<span class="mtrl-body-small quiet num">{f.change.text} {f.change.against}</span>
      {:else if f.note}<span class="mtrl-body-small quiet num">{f.note}</span>{/if}
    </li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--mtrl-space-100);
  }
  /* An odd one at the end takes the line. */
  li:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
  @media (min-width: 840px) {
    ul {
      grid-template-columns: repeat(var(--count), minmax(0, 1fr));
    }
    li:last-child:nth-child(odd) {
      grid-column: auto;
    }
  }
  li {
    gap: var(--mtrl-space-50);
    min-width: 0;
    padding: var(--mtrl-space-200);
  }
  .value {
    display: flex;
    align-items: center;
    gap: var(--mtrl-space-100);
    min-width: 0;
  }
  .photo {
    width: 32px;
    flex: none;
  }
</style>
