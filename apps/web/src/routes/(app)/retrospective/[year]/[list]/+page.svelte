<script lang="ts">
  import { YearList } from "../../../../../features/retrospective/index.ts";
  import { listTitle } from "../../../../../features/retrospective/lists.ts";

  let { data } = $props();
</script>

<svelte:head><title>{listTitle(data.list)} {data.first.year} · Apollon</title></svelte:head>

{#key `${data.list} ${data.first.year}`}
  <YearList
    owner={data.owner}
    list={data.list}
    first={data.first}
    years={data.years}
    thisYear={data.thisYear}
    utcOffset={data.utcOffset}
  />
{/key}
