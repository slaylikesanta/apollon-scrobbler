<!-- Light or dark in one click: a quiet round button for the top right corner. The settings also offer "system". -->
<script lang="ts">
  import { m } from "../../paraglide/messages.js";
  import { useTheme } from "./context.ts";
  import ThemeIcon from "./ThemeIcon.svelte";

  const theme = useTheme();
</script>

<button type="button" title={m.theme_flip()} aria-label={m.theme_flip()} onclick={theme.flip}>
  <ThemeIcon />
</button>

<style>
  button {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: none;
    color: var(--muted);
    cursor: pointer;
  }
  button:hover {
    background: var(--raised);
    color: var(--ink);
  }
  @media (pointer: coarse) {
    button {
      width: 44px;
      height: 44px;
    }
  }
</style>
