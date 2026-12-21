import { paraglideVitePlugin } from "@inlang/paraglide-js";
import adapter from "@sveltejs/adapter-cloudflare";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig, type PluginOption } from "vite-plus";
import { csrf } from "./src/edge/csrf.ts";

// Tests run plain TypeScript modules (models, formatting, edge): no Worker runtime, no SvelteKit.
const testing = process.env.VITEST === "true";

/**
 * Framework plugins are typed against upstream Vite while this config is Vite+'s: same plugin API,
 * two copies of the types. One explicit widening here keeps the rest of the config checked.
 */
const plugin = (p: unknown) => p as PluginOption;

// Compiles messages/*.json into typed message functions (src/paraglide, git-ignored).
const paraglide = plugin(
  paraglideVitePlugin({
    project: "./project.inlang",
    outdir: "./src/paraglide",
    strategy: ["cookie", "preferredLanguage", "baseLocale"],
  }),
);

/**
 * The dependency scan cannot follow Paraglide's virtual modules, so dev would discover these one page at a
 * time and reload mid-request. Listed up front, they are bundled once.
 */
const prebundle = [
  "@ui-sdk/svelte/button",
  "@ui-sdk/svelte/field",
  "@ui-sdk/svelte/input",
  "@ui-sdk/svelte/menu",
  "@ui-sdk/svelte/segmented-control",
  "@ui-sdk/svelte/select",
  "@ui-sdk/svelte/switch",
  "@ui-sdk/svelte/toast",
  "better-auth/client",
  "better-auth/client/plugins",
  "@better-auth/api-key/client",
  "@better-auth/oauth-provider/client",
];

export default defineConfig({
  server: { port: 3000 },
  optimizeDeps: { include: prebundle, noDiscovery: false },
  ssr: { optimizeDeps: { include: prebundle } },
  plugins: testing
    ? [paraglide]
    : [
        paraglide,
        // SvelteKit's config lives here (Kit 3). The Cloudflare adapter builds the Worker from wrangler.jsonc.
        plugin(sveltekit({ adapter: adapter(), csrf, files: { assets: "public" } })),
      ],
  test: {
    environment: "happy-dom",
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    setupFiles: ["./tests/setup.ts"],
  },
});
