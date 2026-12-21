<!-- Figures in a flat row under a thin rule: tiny uppercase label, the number, its change against a previous period. -->
<script lang="ts">
  import type { Figure } from "./items.ts";

  let { figures }: { figures: Figure[] } = $props();
</script>

<dl>
  {#each figures as f (f.label)}
    <div>
      <dt>{f.label}</dt>
      <dd class={["num", { long: f.value.length > 9 }]}>{f.value}</dd>
      {#if f.change}
        <dd class={["change num", f.change.up ? "up" : "down"]}>
          {f.change.text} <span>{f.change.against}</span>
        </dd>
      {/if}
    </div>
  {/each}
</dl>

<style>
  dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(140px, 45%), 1fr));
    margin: 0;
    border-top: 1px solid var(--line);
  }
  div {
    display: grid;
    align-content: start;
    gap: 2px;
    padding: var(--space-3) var(--space-4) var(--space-3) 0;
    border-bottom: 1px solid var(--line);
  }
  dt {
    color: var(--muted);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  dd {
    margin: 0;
    font-size: 24px;
    font-weight: 800;
    letter-spacing: -0.03em;
  }
  dd.long {
    font-size: 18px;
  }
  .change {
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0;
  }
  .change span {
    font-weight: 400;
    color: var(--faint);
  }
  .up {
    color: var(--up);
  }
  .down {
    color: var(--down);
  }
</style>
