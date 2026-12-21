<script lang="ts">
  import { page } from "$app/state";
  import { ErrorView } from "../../features/errors/index.ts";
</script>

<ErrorView status={page.status} />
