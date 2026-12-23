<script lang="ts">
  import { page } from "$app/state";
  import { ErrorView } from "../features/errors/index.ts";
</script>

<!-- Outside the app's frame (an address no page answers): the name at the top, as everywhere. -->
<header><a href="/">Apollon</a></header>
<ErrorView status={page.status} />

<style>
  header {
    display: flex;
    align-items: center;
    height: var(--topbar);
    padding: 0 var(--page-x);
  }
  a {
    font-size: var(--text-figure);
    font-weight: 800;
    letter-spacing: -0.04em;
  }
</style>
