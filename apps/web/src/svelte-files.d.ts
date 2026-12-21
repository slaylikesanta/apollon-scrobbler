// The lint's type checker reads TypeScript only: to it, a component is any component. svelte-check
// (`vp run check`) reads the .svelte files themselves and types each one exactly.
declare module "*.svelte" {
  import type { Component } from "svelte";
  const component: Component<Record<string, unknown>>;
  export default component;
}
