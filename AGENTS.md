# Scrobbler: guide for coding agents

A ListenBrainz-compatible scrobbler that runs on Cloudflare Workers (Hono + Turso/libSQL or D1 + KV), with accounts and
user tokens from Better Auth. Monorepo managed by Vite+ (`vp`) and pnpm workspaces.

## Layout

```
apps/
  web/            Front (SvelteKit + Material 3) on its own Worker. Relays /api/auth, /v1 and /1
                  to the API through a service binding (same origin = first-party Better Auth cookies).
  mcp/            Remote MCP server (Streamable HTTP, stateless) on its own Worker: MCP tools over /v1, through a
                  service binding, with the caller's own token. Deployed at <web origin>/mcp by a Worker route.
  api/            Hono Worker. src/protocols/native → /v1 (own JSON API, OpenAPI at /v1/openapi.json),
                  src/protocols/listenbrainz → /1 (ListenBrainz-compatible), Better Auth → /api/auth
packages/
  types/          Wire (ListenBrainz) and domain types. No runtime code.
  core/           Business rules behind ports. No I/O, no Cloudflare, no Better Auth.
  db-d1/          The SQLite repositories (written against a D1-shaped driver) + all SQL migrations
  db-libsql/      Turso / libSQL driver for those same repositories (production database)
  cache-kv/       Workers KV implementation of core's Cache
  auth/           Better Auth setup (username + API key plugins) + core's TokenVerifier
  client/         Typed client of the native API (/v1) over any fetch-like transport (web front, MCP server)
  testing/        Node-only doubles: D1 on node:sqlite, KV in memory
```

## Dependency rules (keep them)

- `types` depends on nothing. `core` depends only on `types`. `client` depends on nothing (it mirrors the wire format).
- Adapters (`db-*`, `cache-*`, `auth`) depend on `core` and `types`, never on each other or on apps.
- Only `apps/api/src/http/container.ts` picks concrete adapters. Routes talk to `c.var.services` only.
- A protocol (`apps/api/src/protocols/<name>`) only maps its wire format to core services; rules live in core,
  so every protocol behaves the same. A new protocol (e.g. Last.fm) is a new folder mounted in `app.ts`.
- The native API is documented by hand: shapes in `protocols/native/openapi.ts`, prose (overview, tags, operation and parameter descriptions, examples) in `openapi-docs.ts`. Tests check every documented path is routed, every response field is documented, and every operation/parameter has a description. Served at `/v1/openapi.json`, browsable at `/v1/docs`.
- `testing` and every `*/testing` subpath are for tests: never import them from runtime code.
- Internal packages are consumed as TypeScript source (`exports` points to `src/index.ts`); no build step.
- Imports use explicit `.ts` extensions. One module per folder with an `index.ts` or a named file; no catch-all utils.

## Web front (apps/web)

- SvelteKit (Svelte 5 runes) on Cloudflare Workers (`@sveltejs/adapter-cloudflare`, pinned). Kit's config lives in `vite.config.ts`
  (no svelte.config.js); `tsconfig.json` extends `$app/tsconfig` and maps `.svelte` files for TypeScript 7 (`contentMappers`).
- A personal instance: every screen shows the owner's profile (`locals.owner`, from GET /v1/instance, cached once known). No
  landing page and no per-user URLs (`/u/...` redirects to the matching screen). Addresses and their parameters are in
  English (`/history?before=`, `/explore?artist=&track=`); the former French ones redirect (`formerPath`, in the hook). Before the first account, `/signup`.
- `src/hooks.server.ts` is the Worker's request path: `/covers` and the API paths are relayed (`src/edge`, service binding `API`;
  `API_ORIGIN` in `.dev.vars` for local dev; the API's own `.dev.vars` then needs `BASE_URL=http://localhost:3001`, or Better
  Auth refuses sign-in with 403 "Invalid origin"), then `locals` (api, utcOffset, owner) and Paraglide's language. Libraries that
  Vite cannot discover through Paraglide's virtual modules are listed in `prebundle` (vite.config.ts): add new ones there.
- `src/api` is the only way to reach the API: `transport.ts` (browser fetch, or the binding with the request's cookie during SSR) plugged into `@scrobbler/client` (`packages/client`: `http.ts`, `endpoints.ts` with one function per /v1 operation, `types.ts` with the shapes from the OpenAPI). New /v1 operations go in the client package, not in the app.
- `src/auth`: Better Auth client (sign-in, first sign-up, API keys, OAuth consent). `src/lib`: formatting, ranges, time zone.
- `src/ui`: covers (`ui/cover`), the snackbar (`ui/snackbar`: `toast()`, one host in the root layout) and the kit (`ui/kit`: Statement (the
  sentence a page opens with; models mark its figures with `strong()`), PageHead (a sentence or a title, a line under it, a control beside it; the
  screen's name is in the app bar), Section, Tabs, More (the end of an infinite list), TrackRows (a list), CardRow and CoverGrid (MediaCards in a
  row that scrolls, or a grid; an artist's picture is round everywhere), DetailHead (the banner an artist, album or track page opens with: the photo, or the
  sleeve over its own colours, the name in white on a shade), PeriodChips (the period as filter chips, right above what it changes; past years behind one chip), Choice (a select), Figures, Facts, Highlights, Bars, LinkButton, Empty, Icon). No data fetching there.
- The look is Material 3 (https://next.md3.io) as the `material` package ships it: its baseline theme, untouched, light or dark with the system,
  its components (`import { Button } from "material/svelte"`) and its stylesheets (imported once in the root layout). Look a component up in its
  documentation before writing one. Its elements draw on the server through `material/ssr/svelte` (`hooks.server.ts`): what is inside one is drawn
  apart, without Svelte's context, so read `page` outside of it.
- Lists, cards and buttons that are links, or that hold a Cover, are the package's own classes (`mtrl-list`, `mtrl-card`, `mtrl-button`) on plain
  markup: its list item and button take no address. In a row or a card that leads somewhere, a link of its own sits above (`z-index`).
- Own CSS is layout, and what the package does not have (the bar chart): scoped `<style>`, colours, type and shapes from its tokens only
  (`--mtrl-sys-*`, the `mtrl-title-large` type classes), spacing from `--mtrl-space-*`, breakpoints at 600, 840 and 1200 px. `src/app.css`
  holds the typefaces (Roboto, self-hosted), the window's margins and resets. Icons are Material Symbols paths (`ui/kit/icons.ts`).
- Covers: every image goes through `/covers` (`src/edge/covers.ts`): resolved once (Cover Art Archive by MBID, else Deezer by name with
  strict name checks; `size=large` is an artist's photo for a banner, stored apart, MusicBrainz aliases across scripts, else the listen's YouTube thumbnail), stored in R2 (`ARTWORK`, bucket
  `apollon-artwork`) and served with immutable headers; misses are stored as markers. Bump `RESOLVER` to retry stored misses,
  the storage prefix to re-resolve found images, and `LOOKUP_VERSION` (ui/cover/artwork.ts) when browsers must drop cached answers.
  Warm-up: `vpx scripts/warm-covers.ts <origin> <user>`. With no artwork the cover is a neutral tile with a note.
- An album's facts (type, release date, label, length, tracks) come from Deezer (`src/edge/album-sheet.ts`), found by exact
  names (stricter than covers: another version is another album), kept as JSON in the `ARTWORK` bucket (90 days, a miss 7).
  The loader streams them (`albumInfo` in `features/explorer/load.ts`, not awaited): the page never waits for Deezer nor fails
  with it. The progress (`features/explorer/album.ts`) counts a track heard on any release of the artist. Change the version
  in the storage key when the lookup or the sheet's shape changes.
- What outside catalogues say goes through `locals.catalogue` (`src/edge/catalogue.ts`), each answer kept in `ARTWORK`
  (`remembered.ts`: a sheet 90 days, a miss 7, a failure never) and streamed by the loader. An artist's sheet
  (`artist-sheet.ts`) follows links, never names alone: the Deezer artist who has the library's albums, the Wikidata
  item with that Deezer id (`wikidata.ts`; else the MusicBrainz artist linked to that page), their Wikipedia article (always shown with its link, CC BY-SA). A track's facts come from
  Deezer, its credits from Genius (`genius.ts`, secret `GENIUS_TOKEN`, optional), else MusicBrainz by ISRC (`track-sheet.ts`); an album's story by its bar code. MusicBrainz
  (`musicbrainz.ts`) takes about one request a second and is often busy: keep every call going through it.
- An artist's releases are sorted into albums and singles/EPs by their type on Deezer (`releaseTypes` in the same file: the
  whole discography in one request, kept 7 days). The page waits at most `TYPES_WAIT_MS` for it; a release Deezer does not
  have is an album from four tracks heard (`albumGroups`).
- `src/features/<screen>`: one folder per screen (home, explorer, retrospective, history, favourites, search, settings, shell: on compact windows an app bar (search, account) and the sections in a navigation bar; above, no app bar, a navigation rail with the search first and the account at its foot),
  a component plus its pure model (`model.ts`, tested). `src/routes` only wires `+page.server.ts` loaders to features:
  `(app)` has the shell, `(auth)` the sign-in, sign-up and consent pages.
- The explorer's "Sources" tab (`?view=sources`, `features/explorer/sources.ts`) says where the period's listens were played
  and what sent them, from `/v1/users/{u}/stats/sources`: platforms and clients come from what players leave in a listen's
  `extra` (core `sources/names.ts` makes one platform of its domain and its name). Each listen's row shows the same
  (`features/listens/source.ts`): a new platform's domain goes in both lists.
- The explorer's period is one of four (`this_week`, `this_month`, `this_year`, `all_time`) or a year listened (`?period=2025`,
  the API's `range=2025`, from `/stats/years`). A detail page always reads the same way: DetailHead, the period with its sentence and
  figures, what was played, then what the catalogues say. An artist's page shows five tracks and rows of releases, all of them in place on "Tout voir" (`ArtistLists`); a track's page is read day by day over a week or a month (`granularity=day`), month by month
  otherwise; an album or a track with no listen in the period keeps its head, loaded over all time.
- The retrospective shows the start of each list; `/retrospective/<year>/<list>` (`YEAR_LIST_SLUGS` in `features/paths`) shows it in
  full, page by page, from `/v1/users/{u}/stats/wrapped/{list}` (computed and cached in blocks of 500 rows). The years (tabs
  at the top of the review and of the full lists) come from `/stats/years`.
- Messages are Paraglide's (`messages/fr.json`, `en.json`, French first); keep both files with the same keys.
- Dates are formatted in UTC after shifting by the viewer's offset (`lib/timezone.ts`, cookie `utc_offset` for SSR) so server and browser render the same text.
- `vp run check` in apps/web runs svelte-check (component types); `vp check` at the root lints and type-checks the TypeScript.
  Deploy: `cd apps/web && vp run deploy`. Icons in `public/` are rendered from `brand/*.svg` by `sh brand/render.sh`.

## MCP server (apps/mcp)

- Auth: Better Auth's `mcp` plugin (packages/auth) makes the API an OAuth 2.1 server (dynamic client registration, PKCE,
  JWT access tokens audience-bound to `<origin>/mcp`); the web front hosts its login (`/login`) and consent
  (`/consent`) pages and relays `/.well-known/oauth-*` to the API. The API accepts those JWTs like API keys
  (`tokenVerifier`), so the MCP Worker just forwards the header, keeping the public origin for the audience check.
- `src/http/handler.ts` serves `/mcp`: checks `Authorization: Bearer|Token <token>`, resolves the caller once (GET /v1/me,
  cached per isolate for 60 s like the API's own token cache), then builds a fresh `McpServer` + stateless transport per request.
- `src/tools/<area>.ts` registers tools for one area (listens, stats, library, search, favourites) on `ToolContext`
  (`api` = `@scrobbler/client` endpoints, `me`). Tools only call the API, never the database: the API keeps its rules,
  private profiles and rate limits. API errors become tool errors with a hint (`tools/result.ts`).
- Keep each tool to one API request (the cost test checks it); search matches within the cached all-time tops (`src/search`).
- Descriptions are written for the model: say what comes back, the units, and which tool gives the names a tool needs.
- Tests (`tests/`) run an MCP SDK client against the handler in front of the real API on the test database
  (`@scrobbler/api/testing`). Deploy: `cd apps/mcp && vp run deploy` (routes from git-ignored `.env.cloudflare`).

## Adding a storage backend

Implement `Repositories` from `@scrobbler/core` (see `packages/db-d1/src/repositories/*` for the reference
behaviour) in a new `packages/db-<name>`, test it with the same cases as `packages/db-d1/tests`, then switch
the container. Better Auth needs its own adapter for that database too.

## Database (Turso)

- Production runs on **Turso** (libSQL). `packages/db-libsql` adapts a libSQL client to the D1-shaped driver the
  repositories in `packages/db-d1` are written against, so Turso and D1 run the _same_ SQL, migrations and tests,
  and Better Auth uses the same driver. The API picks Turso when `TURSO_DATABASE_URL` is set (Worker secrets
  `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`), else a `DB` D1 binding if one is configured (none is: production deleted its D1 database).
- Turso schema: `vp run @scrobbler/api#db:migrate` (applies `packages/db-d1/migrations`, tracked in
  `_migrations`); `db:status` lists migrations and row counts. Credentials come from `apps/api/.env.turso`
  (git-ignored, see `.env.turso.example`).
- `vp run @scrobbler/api#test` runs the API suite twice: on the D1 double and on libSQL (`TEST_DB=libsql`).
- Turso bills rows read (every row a query _scans_, aggregates included, and an UPDATE reads what it changes)
  and rows written: keep every query index-bounded (the query-plan test enforces it), never `count(*)` a growing
  table at request time (use maintained counters such as `users.listen_count`), batch writes.

- Migrations live in `packages/db-d1/migrations`, applied to Turso by `apps/api/scripts/turso.ts` (`vp run @scrobbler/api#db:migrate`), tracked by file name and applied in name order. Never edit or rename one that is applied: add the next number. (If a rename is ever unavoidable, update its row in `_migrations` in the same step, or it runs again.)
- `0001_auth.sql` is generated: `vp run @scrobbler/auth#migration` prints it. Regenerate when Better Auth or its plugins change, and add a new numbered migration for the difference rather than editing an applied one.
- Query budget matters (Turso counts every row a query scans; D1 also limits statements per invocation and bound parameters):
  - batch inserts go through one `json_each` statement per ~900 KB of listens;
  - `users.listen_count` and `users.data_version` are maintained in the same batch via `changes()`, never by counting;
  - every listen read is bounded by an index on `(user_id, listened_at, …)` or `(user_id, artist_name, …)` (tests/query-plans.test.ts);
  - stats are cached per isolate for every user, and in KV too above `CACHE_MIN_LISTENS` (500 on Turso), keyed by
    `users.data_version`: any change to a user's listens (insert, delete, merge) refreshes them. Anything that changes listens
    outside the repositories (scripts) must bump `data_version`.
- Names are normalized at ingest (core `artists/names.ts`, `albums/names.ts`): a bilingual credit ("헤이즈 Heize") joins the
  artist the library already has and its other forms are learned in `artist_aliases`; content advisories ("[Clean]") are dropped
  and an edition ("(Deluxe)") joins the plain album when the library has it. Only names with a marker cost a lookup.
  Track titles that only differ by case, quotes or spacing are one track per first credited artist (core `tracks/names.ts`,
  `track_names`, 0017), under the spelling with the most capitals ("HIGH" over "High").
  A service's type label ("Song • STAYC") is stripped from artist names before anything else.
  `dedupe-tracks` also records "T (feat. X)" under "T" when listens of "T" credit those guests (`isPlainTitle`); other
  featurings stay apart, some are other versions ("Anti-Hero (feat. Bleachers)").
  A listen sent without an album joins the only album the library has that title on, under that credit (core
  `knownAlbums`); a title on several albums stays without one. Existing listens: `vpx scripts/turso.ts fill-albums`.
  Existing duplicates: `vpx scripts/turso.ts merge-artist|merge-album|dedupe-tracks` in apps/api.
- Obsessions keep a history (`obsession_history`, 0011): setting a different track closes the open period and opens
  a new one; setting the same track again changes nothing.
- Artist-level stats count a joint credit ("A & B", "A feat. B") for each artist: core's `splitArtistCredit` decides
  the split, `artist_credits` (0005) stores it for joint credits only, written in the insert batch; queries go through
  `packages/db-d1/src/artists.ts`. Tracks and albums keep the credit as written, and count for their
  first credited artist everywhere: a guest's page links to that artist's track, whose sleeve it shows.
  A listen naming fewer artists than its track's fullest credit ("Drake" for "Drake, Future & Molly Santana") takes that
  credit (`track_credits`, 0018, learned at ingest when a joint credit arrives), only when it is the same track: common
  album, no "(feat. X)" title kept apart. Existing listens: `vpx scripts/turso.ts dedupe-guests` (`--also` for one it
  leaves out). After changing the split rules,
  rerun `vp run db:backfill-credits` in apps/api and bump the stats cache key version.
- Tests assert round trips through `SqliteD1.roundTrips`; keep hot paths at one round trip.

- Lost artists ("Perdus de vue", core `lost/service.ts`): no listen for `LOST_AFTER_YEARS` and at least `LOST_MIN_LISTENS`
  of them, one at a time on the owner's home,
  all of them on `/lost`. Only the owner reads them, even on a public profile (`ownUser()`, 404 for others). The answer goes to `artist_choices` (0019): `kept` or `hidden`.
  Hiding never touches listens: every read that names an artist, album or track carries `VISIBLE`
  (`packages/db-d1/src/artists.ts`), which leaves out the artist and the joint credits naming them; a new read must too
  (`apps/api/tests/lost.test.ts` checks every documented one). Plain totals (listens, time, streaks, clock) keep counting them.
  `users.hidden_version` is in the stats cache keys so a hidden artist leaves at once; only the owner's export asks for
  hidden listens (`includeHidden`).

- Frozen moments ("Figer ce moment", core `moments/service.ts`, `artist_moments`, 0020): the owner's button on an artist's
  page stores a copy of what it says over all time (listens, tracks, first and last listens, ten top tracks, the picture's
  `/covers` address). Nothing is recomputed: the copy is taken from an exact read (`exact`, a freshly read user), and
  `/moments?artist=` shows it read-only. Reads leave out hidden artists like the rest (the list is filtered when read).

## Auth

- Accounts, sessions and API keys are Better Auth's (`user`, `session`, `account`, `verification`, `apikey`), plus the OAuth
  provider's tables for MCP clients (`oauth*`, `jwks`, migration 0008).
- A ListenBrainz user token is a Better Auth API key, sent as `Authorization: Token <key>`.
- Players love tracks through `/1/feedback/*` (ListenBrainz's feedback API, the track named by `artist_name` and `track_name` since
  this server has no MSID lookup) and set the obsession through `/1/obsession` (GET, POST, DELETE, or POST with `active: false`; this server's own).
- The scrobbler profile (`users` row) is created by the `user.create.after` hook; its `name` is the username.
- Private profiles (`users.is_private`): every read of a user's data goes through `readableUser()` (apps/api/src/http/require-user.ts), which 404s for anyone but the owner, except the track playing now and the last listen (`publicUser()`; `/listens?limit=1` alone), which anyone reads. New read routes must use it, or `ownUser()` for what stays the user's own on a public profile.
- Token checks are cached per isolate for 60 s (`AUTH_CACHE_TTL`), so a revoked key keeps working up to that long.

## Commands

```
vp install            # after pulling
vp check --fix        # format, lint, type-check
vp run -r test        # all tests
cd apps/api && vp run dev   # local Worker on :8787 (copy .dev.vars.example to .dev.vars first)
```

## Conventions

- Errors leave the API as `{ "code": <status>, "error": "<message>" }` (`ApiError` in core).
- Timestamps are Unix seconds (UTC) everywhere.
- Every module gets tests; behaviour that mirrors ListenBrainz cites its rule in a comment.
- Never commit secrets or account-specific IDs: `.dev.vars`, `.env*` are ignored; production secrets go through `wrangler secret put`. `wrangler.jsonc` keeps a placeholder KV ID; the real one lives in `apps/api/.env.cloudflare` and `vp run deploy` injects it. Turso credentials live in `apps/api/.env.turso` and in Worker secrets.
