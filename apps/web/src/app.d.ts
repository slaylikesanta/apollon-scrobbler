import type { Api } from "./api/index.ts";
import type { WebEnv } from "./edge/env.ts";

declare global {
  namespace App {
    interface Locals {
      /** The API for this request: through the binding, with the visitor's cookie. */
      api: Api;
      /** What the catalogue says of an album (type, date, label, tracks); null when it is not known. Never throws. */
      albumSheet: (
        artist: string,
        album: string,
      ) => Promise<import("./edge/album-sheet.ts").AlbumSheet | null>;
      /** The type of each release of an artist; null when the artist is not known. Never throws. */
      releaseTypes: (
        artist: string,
      ) => Promise<import("./edge/album-sheet.ts").ReleaseTypes | null>;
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
