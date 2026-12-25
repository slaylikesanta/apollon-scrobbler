import type { Api } from "./api/index.ts";
import type { WebEnv } from "./edge/env.ts";

declare global {
  namespace App {
    interface Locals {
      /** The API for this request: through the binding, with the visitor's cookie. */
      api: Api;
      /** What outside catalogues know of an artist, an album or a track (edge/catalogue.ts). */
      catalogue: import("./edge/catalogue.ts").Catalogue;
      /** The visitor's UTC offset in minutes (cookie `utc_offset`, 0 until the browser sets it). */
      utcOffset: number;
      /** User name of the instance owner: a personal instance shows that one profile. Null before sign-up. */
      owner: string | null;
    }
    interface Platform {
      env: WebEnv;
      ctx?: { waitUntil(promise: Promise<unknown>): void };
    }
  }
}

export {};
