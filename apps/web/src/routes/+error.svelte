<script lang="ts">
  import { page } from "$app/state";
  import { ErrorView } from "../features/errors/index.ts";
</script>

<!-- Outside the app's frame: an address no page answers. -->
<ErrorView status={page.status} />
