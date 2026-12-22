import type { Api } from "./api/index.ts";
import type { WebEnv } from "./edge/env.ts";
import type { Theme } from "./lib/theme.ts";

declare global {
  namespace App {
    interface Locals {
      /** The API for this request: through the binding, with the visitor's cookie. */
      api: Api;
      /** The visitor's UTC offset in minutes (cookie `utc_offset`, 0 until the browser sets it). */
      utcOffset: number;
      /** Light, dark or the device's own (cookie `theme`), written on <html> before the first paint. */
      theme: Theme;
      /** User name of the instance owner: a personal instance shows that one profile. Null before sign-up. */
      owner: string | null;
    }
    interface Platform {
      env: WebEnv;
    }
  }
}

export {};
