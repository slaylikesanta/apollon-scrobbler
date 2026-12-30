<!--
  A value to paste elsewhere (server address, a new key): a read-only field whose trailing icon copies it, and
  says when it worked.
-->
<script lang="ts">
  import { TextField } from "material/svelte";
  import { m } from "../../paraglide/messages.js";
  import { iconMarkup } from "../../ui/kit/index.ts";

  let { value, label }: { value: string; label: string } = $props();
  let copied = $state(false);

  async function copy() {
    await navigator.clipboard.writeText(value);
    copied = true;
    setTimeout(() => (copied = false), 1600);
  }
</script>

<TextField
  variant="outlined"
  readonly
  {label}
  {value}
  trailingIcon={iconMarkup(copied ? "check" : "copy")}
  trailingIconLabel={copied ? m.copied() : m.copy()}
  ontrailing={copy}
/>
