/** The Worker's bindings (the real ones on Cloudflare, emulated by the adapter in `vp dev`). */
import type { WebEnv } from "./env.ts";

export async function workerEnv(): Promise<WebEnv> {
  // Imported lazily so tests never load `cloudflare:workers`.
  const mod = (await import("cloudflare:workers")) as unknown as { env: WebEnv };
  return mod.env;
}
