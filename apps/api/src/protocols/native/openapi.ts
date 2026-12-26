import { enrich } from "./openapi-docs.ts";

/**
 * OpenAPI 3.1 description of the native API, served at `/v1/openapi.json`.
 * Keep in sync with routes.ts: tests check that every path documented here is routed.
 */
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: unknown) => ({ "application/json": { schema } });
const ok = (description: string, schema?: unknown) => ({
  description,
  ...(schema ? { content: json(schema) } : {}),
});
const errors = {
  "400": ok("Invalid request", ref("Error")),
  "401": ok("Missing or invalid token", ref("Error")),
  "404": ok("Unknown user", ref("Error")),
};
const userName = {
  name: "userName",
  in: "path",
  required: true,
  schema: { type: "string" },
  description:
    "Case-insensitive. A private profile is readable only by its owner (send the token or session); others get 404, except for the track playing now and the last listen.",
};
const range = {
  name: "range",
  in: "query",
  schema: {
    anyOf: [
      {
        enum: [
          "this_week",
          "this_month",
          "this_year",
          "week",
          "month",
          "quarter",
          "half_yearly",
          "year",
          "all_time",
        ],
      },
      { type: "string", pattern: "^20\\d\\d$" },
    ],
    default: "all_time",
  },
  description:
    "this_* = current period so far; week, month, quarter, half_yearly, year = last complete one; a year (2025) = that calendar year (UTC).",
};
const secured = [{ token: [] }, { session: [] }];

const utcOffsetParam = {
  name: "utcOffset",
  in: "query",
  schema: { type: "integer", minimum: -720, maximum: 840, default: 0 },
  description:
    "Minutes to add to UTC so hours and days follow local time (Paris: 60 in winter, 120 in summer).",
};
const q = (name: string, schema: Record<string, unknown>, description?: string) => ({
  name,
  in: "query",
  schema,
  ...(description ? { description } : {}),
});
const limitParam = (fallback: number) =>
  q("limit", { type: "integer", minimum: 1, maximum: 100, default: fallback });
const entityParam = q("entity", {
  enum: ["artists", "recordings", "releases"],
  default: "artists",
});
const granularityParam = q(
  "granularity",
  { enum: ["week", "month", "year"], default: "month" },
  "Weeks start on Monday and are labelled by that Monday's date.",
);
const pathParam = (name: string, description: string) => ({
  name,
  in: "path",
  required: true,
  schema: { type: "string" },
  description,
});
const entityItem = {
  type: "object",
  properties: {
    artistName: { type: "string" },
    trackName: { type: ["string", "null"] },
    releaseName: { type: ["string", "null"] },
    listenCount: { type: "integer" },
  },
};

/** A read-only per-user insight: GET, public unless the profile is private, cached until new listens arrive. */
function insight(
  summary: string,
  description: string,
  parameters: unknown[],
  properties: Record<string, unknown>,
) {
  return {
    get: {
      summary,
      description,
      parameters: [userName, ...parameters],
      responses: {
        "200": ok(summary, {
          type: "object",
          properties: { ...properties, lastUpdated: { type: "integer" } },
        }),
        "400": errors["400"],
        "404": errors["404"],
      },
    },
  };
}
const nullableObject = (properties: Record<string, unknown>, description?: string) => ({
  type: ["object", "null"],
  properties,
  ...(description ? { description } : {}),
});
const list = (properties: Record<string, unknown>) => ({
  type: "array",
  items: { type: "object", properties },
});
const rangeProps = {
  range: { type: "string" },
  from: { type: "integer" },
  to: { type: "integer" },
};
const counted = (extra: Record<string, unknown> = {}) => ({
  type: "array",
  items: { ...entityItem, properties: { ...entityItem.properties, ...extra } },
});

const insightPaths = {
  "/users/{userName}/stats/clock": insight(
    "Listens per hour, per weekday, and the weekday × hour heatmap",
    "`heatmap[weekday][hour]`, weekday 0 = Monday. All three come from one query, so they always agree.",
    [range, utcOffsetParam],
    {
      ...rangeProps,
      utcOffset: { type: "integer" },
      hours: {
        type: "array",
        items: {
          type: "object",
          properties: { hour: { type: "integer" }, listenCount: { type: "integer" } },
        },
      },
      weekdays: {
        type: "array",
        items: {
          type: "object",
          properties: { weekday: { type: "string" }, listenCount: { type: "integer" } },
        },
      },
      heatmap: { type: "array", items: { type: "array", items: { type: "integer" } } },
    },
  ),
  "/users/{userName}/stats/streaks": insight(
    "Days in a row with at least one listen",
    "The current streak is alive if the last listening day is today or yesterday (local time).",
    [utcOffsetParam],
    {
      utcOffset: { type: "integer" },
      activeDays: { type: "integer" },
      current: {
        type: "object",
        properties: {
          days: { type: "integer" },
          since: { type: ["string", "null"], format: "date" },
        },
      },
      longest: {
        type: ["object", "null"],
        properties: { days: { type: "integer" }, from: { type: "string" }, to: { type: "string" } },
      },
    },
  ),
  "/users/{userName}/stats/discoveries": insight(
    "Artists and tracks heard for the very first time in the range",
    "`total` counts every discovery; `items` are the most played ones, with their all-time listen count.",
    [range, limitParam(25)],
    {
      ...rangeProps,
      artists: {
        type: "object",
        properties: {
          total: { type: "integer" },
          items: counted({ firstListenedAt: { type: "integer" } }),
        },
      },
      tracks: {
        type: "object",
        properties: {
          total: { type: "integer" },
          items: counted({ firstListenedAt: { type: "integer" } }),
        },
      },
    },
  ),
  "/users/{userName}/stats/forgotten": insight(
    "Favourites not played for a while",
    "Entities with at least `minListens` listens and none in the last `months` months, most played first.",
    [
      q("months", { type: "integer", minimum: 1, maximum: 120, default: 6 }),
      q("minListens", { type: "integer", minimum: 1, default: 10 }),
      entityParam,
      limitParam(25),
    ],
    {
      months: { type: "integer" },
      minListens: { type: "integer" },
      entity: { type: "string" },
      items: counted({ lastListenedAt: { type: "integer" } }),
    },
  ),
  "/users/{userName}/stats/on-repeat": insight(
    "Tracks on repeat",
    "Tracks played at least twice in the last 7 days and more than in the 7 days before.",
    [limitParam(10)],
    {
      from: { type: "integer" },
      to: { type: "integer" },
      items: counted({
        current: { type: "integer" },
        previous: { type: "integer" },
        change: { type: "integer" },
      }),
    },
  ),
  "/users/{userName}/stats/trends": insight(
    "Rising and falling artists, tracks or albums",
    "Compares the range with the previous period of the same length. `all_time` is refused.",
    [{ ...range, schema: { ...range.schema, default: "this_month" } }, entityParam, limitParam(10)],
    {
      ...rangeProps,
      previous: {
        type: "object",
        properties: { from: { type: "integer" }, to: { type: "integer" } },
      },
      rising: counted({
        current: { type: "integer" },
        previous: { type: "integer" },
        change: { type: "integer" },
      }),
      falling: counted({
        current: { type: "integer" },
        previous: { type: "integer" },
        change: { type: "integer" },
      }),
    },
  ),
  "/users/{userName}/stats/compare": insight(
    "This period against the previous one",
    "Totals of both periods and the change in percent (null when the previous period is empty). `all_time` is refused.",
    [{ ...range, schema: { ...range.schema, default: "this_month" } }],
    {
      ...rangeProps,
      current: { type: "object" },
      before: { type: "object" },
      changePercent: { type: "object", additionalProperties: { type: ["number", "null"] } },
    },
  ),
  "/users/{userName}/stats/one-shots": insight(
    "Tracks played exactly once",
    "Most recent first.",
    [range, limitParam(25)],
    { ...rangeProps, total: { type: "integer" }, items: counted() },
  ),
  "/users/{userName}/stats/chart": insight(
    "Top N of each period, for an animated ranking",
    "One entry per week, month or year with its ranked items.",
    [range, entityParam, granularityParam, limitParam(10), utcOffsetParam],
    {
      ...rangeProps,
      entity: { type: "string" },
      granularity: { type: "string" },
      periods: {
        type: "array",
        items: {
          type: "object",
          properties: {
            period: { type: "string" },
            items: counted({ rank: { type: "integer" }, period: { type: "string" } }),
          },
        },
      },
    },
  ),
  "/users/{userName}/stats/diversity": insight(
    "How varied the listening is",
    "Shares are percentages of all listens in the range.",
    [range],
    {
      ...rangeProps,
      listenCount: { type: "integer" },
      artistCount: { type: "integer" },
      topArtistListens: { type: "integer" },
      top10ArtistListens: { type: "integer" },
      topArtistShare: { type: "number" },
      top10ArtistShare: { type: "number" },
      uniqueArtistRatio: { type: "number", description: "Distinct artists per 100 listens." },
    },
  ),
  "/users/{userName}/stats/sessions": insight(
    "Listening sessions",
    "A session ends after `gapMinutes` without a listen.",
    [range, q("gapMinutes", { type: "integer", minimum: 5, maximum: 1440, default: 30 })],
    {
      ...rangeProps,
      gapMinutes: { type: "integer" },
      sessionCount: { type: "integer" },
      averageListens: { type: "number" },
      averageDurationSeconds: {
        type: "integer",
        description: "From the first to the last listen of the session.",
      },
      longest: {
        type: ["object", "null"],
        properties: {
          listenCount: { type: "integer" },
          startedAt: { type: "integer" },
          endedAt: { type: "integer" },
        },
      },
    },
  ),
  "/users/{userName}/stats/album-sessions": insight(
    "Albums played through in one go",
    "Runs of consecutive listens of one album with at least minTracks distinct tracks.",
    [
      range,
      q("minTracks", { type: "integer", minimum: 2, maximum: 100, default: 5 }),
      q("gapMinutes", { type: "integer", minimum: 5, maximum: 1440, default: 30 }),
      limitParam(10),
    ],
    {
      ...rangeProps,
      gapMinutes: { type: "integer" },
      minTracks: { type: "integer" },
      total: { type: "integer", description: "Every run in the range, beyond the ones listed." },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            artistName: { type: "string" },
            releaseName: { type: "string" },
            releaseMbid: { type: ["string", "null"] },
            trackCount: {
              type: "integer",
              description: "Distinct tracks of the album in the run.",
            },
            listenCount: { type: "integer" },
            startedAt: { type: "integer" },
            endedAt: { type: "integer" },
          },
        },
      },
    },
  ),
  "/users/{userName}/stats/repeats": insight(
    "Tracks played back to back",
    "Each track's longest run of consecutive plays (2 or more), longest first, then most recent.",
    [range, limitParam(10)],
    {
      ...rangeProps,
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            artistName: { type: "string" },
            trackName: { type: "string" },
            longestRun: { type: "integer" },
            startedAt: { type: "integer" },
          },
        },
      },
    },
  ),
  "/users/{userName}/stats/wrapped": insight(
    "A year in review",
    "Totals, month by month, listening clock, top 10 artists / tracks / albums with listening time, busiest day and month, favourite hour, longest streak and session, discoveries, and the year before.",
    [
      q("year", { type: "integer", minimum: 2002 }, "Defaults to the current year."),
      utcOffsetParam,
    ],
    {
      year: { type: "integer" },
      firstYear: { type: "integer", description: "Year of the user's first listen (local time)." },
      utcOffset: { type: "integer" },
      from: { type: "integer" },
      to: { type: "integer" },
      recordingCount: { type: "integer" },
      releaseCount: { type: "integer" },
      firstListenedAt: { type: ["integer", "null"] },
      lastListenedAt: { type: ["integer", "null"] },
      listenCount: { type: "integer" },
      artistCount: { type: "integer" },
      listeningTimeMs: { type: "integer" },
      activeDays: { type: "integer" },
      averagePerDay: { type: "number", description: "Listens per day of the year so far." },
      longestStreakDays: { type: "integer" },
      longestStreak: nullableObject(
        {
          days: { type: "integer" },
          from: { type: "string", format: "date" },
          to: { type: "string", format: "date" },
        },
        "Most local days in a row with at least one listen.",
      ),
      busiestDay: nullableObject(
        { date: { type: "string", format: "date" }, listenCount: { type: "integer" } },
        "Local calendar day with the most listens.",
      ),
      busiestMonth: nullableObject({
        month: { type: "string", description: "YYYY-MM" },
        listenCount: { type: "integer" },
      }),
      favouriteHour: nullableObject({
        hour: { type: "integer", minimum: 0, maximum: 23, description: "Local hour." },
        listenCount: { type: "integer" },
      }),
      months: list({
        month: { type: "string", description: "YYYY-MM" },
        listenCount: { type: "integer" },
        topArtist: nullableObject({ artist: { type: "string" }, listenCount: { type: "integer" } }),
      }),
      hours: {
        type: "array",
        items: { type: "integer" },
        description: "Listens per local hour, 0 to 23.",
      },
      weekdays: {
        type: "array",
        items: { type: "integer" },
        description: "Listens per weekday, Monday first.",
      },
      topArtists: list({
        artist: { type: "string" },
        listenCount: { type: "integer" },
        listeningTimeMs: { type: "integer" },
      }),
      topTracks: list({
        artist: { type: "string" },
        track: { type: "string" },
        album: { type: ["string", "null"] },
        listenCount: { type: "integer" },
        listeningTimeMs: { type: "integer" },
      }),
      topAlbums: list({
        artist: { type: "string" },
        album: { type: "string" },
        listenCount: { type: "integer" },
        listeningTimeMs: { type: "integer" },
      }),
      topCounts: {
        type: "object",
        description: "How many artists, tracks and albums each full list holds.",
        properties: {
          artists: { type: "integer" },
          recordings: { type: "integer" },
          releases: { type: "integer" },
        },
      },
      newArtists: { type: "integer" },
      newTracks: { type: "integer" },
      topDiscoveries: counted({ firstListenedAt: { type: "integer" } }),
      topNewTracks: counted({ firstListenedAt: { type: "integer" } }),
      longestSession: nullableObject(
        {
          listenCount: { type: "integer" },
          startedAt: { type: "integer" },
          endedAt: { type: "integer" },
        },
        "Listens with less than 30 minutes between them.",
      ),
      sessionCount: { type: "integer" },
      previousYear: nullableObject(
        {
          year: { type: "integer" },
          listenCount: { type: "integer" },
          artistCount: { type: "integer" },
          recordingCount: { type: "integer" },
          listeningTimeMs: { type: "integer" },
          listenChange: { type: ["number", "null"], description: "Percent change of listens." },
          artistChange: { type: ["number", "null"], description: "Percent change of artists." },
          timeChange: {
            type: ["number", "null"],
            description: "Percent change of listening time.",
          },
        },
        "The year before, for comparison; null without listens that year.",
      ),
    },
  ),
  "/users/{userName}/stats/wrapped/{list}": insight(
    "One full list of a year in review",
    "Every artist, track or album of the year, or everything discovered that year, page by page.",
    [
      {
        name: "list",
        in: "path",
        required: true,
        schema: { enum: ["artists", "recordings", "releases", "new-artists", "new-recordings"] },
        description:
          "`artists`, `recordings`, `releases`: the year's tops. `new-artists`, `new-recordings`: heard for the first time that year.",
      },
      q("year", { type: "integer", minimum: 2002 }, "Defaults to the current year."),
      utcOffsetParam,
      limitParam(50),
      q("offset", { type: "integer", minimum: 0, default: 0 }),
    ],
    {
      year: { type: "integer" },
      list: { type: "string" },
      utcOffset: { type: "integer" },
      from: { type: "integer" },
      to: { type: "integer" },
      total: { type: "integer", description: "Rows in the whole list." },
      limit: { type: "integer" },
      offset: { type: "integer" },
      items: counted({
        listeningTimeMs: { type: "integer", description: "Tops only." },
        firstListenedAt: { type: "integer", description: "Discoveries only." },
      }),
    },
  ),
  "/users/{userName}/stats/years": insight(
    "The years with listens",
    "Newest first: each one has a year in review.",
    [utcOffsetParam],
    { utcOffset: { type: "integer" }, years: { type: "array", items: { type: "integer" } } },
  ),
  "/users/{userName}/stats/sources": insight(
    "Where the listens were played and what sent them",
    "Listens per platform and per client, and the platforms year by year.",
    [range, utcOffsetParam],
    (() => {
      const platforms = {
        type: "array",
        items: {
          type: "object",
          properties: {
            platform: { type: ["string", "null"], description: "Null: the listens name none." },
            listenCount: { type: "integer" },
          },
        },
      };
      return {
        ...rangeProps,
        utcOffset: { type: "integer" },
        total: { type: "integer", description: "Listens in the window." },
        platforms: {
          type: "array",
          items: {
            type: "object",
            properties: {
              ...platforms.items.properties,
              artists: {
                type: "array",
                description: "The platform's most listened artists, at most 5.",
                items: {
                  type: "object",
                  properties: { artist: { type: "string" }, listenCount: { type: "integer" } },
                },
              },
            },
          },
        },
        clients: {
          type: "array",
          items: {
            type: "object",
            properties: {
              client: {
                type: ["string", "null"],
                description:
                  "`import` for every import of an export file; null: the listens name none.",
              },
              listenCount: { type: "integer" },
            },
          },
        },
        years: {
          type: "array",
          items: {
            type: "object",
            properties: {
              year: { type: "integer" },
              listenCount: { type: "integer" },
              platforms,
            },
          },
        },
      };
    })(),
  ),
  "/users/{userName}/stats/milestones": insight(
    "The 1st, 10th, 100th, 1000th... listen",
    "Milestones reached so far, and the next one.",
    [],
    {
      listenCount: { type: "integer" },
      next: { type: ["integer", "null"] },
      items: {
        type: "array",
        items: {
          type: "object",
          properties: {
            n: { type: "integer" },
            listenedAt: { type: "integer" },
            artistName: { type: "string" },
            trackName: { type: "string" },
            releaseName: { type: ["string", "null"] },
          },
        },
      },
    },
  ),
  "/users/{userName}/stats/on-this-day": insight(
    "On this day in previous years",
    "What was played on the same calendar day in each earlier year (up to 30 years back); years without listens are left out.",
    [
      q("date", { type: "string", format: "date" }, "Defaults to today (local time)."),
      utcOffsetParam,
      limitParam(5),
    ],
    {
      utcOffset: { type: "integer" },
      date: { type: "string" },
      years: {
        type: "array",
        items: {
          type: "object",
          properties: {
            year: { type: "integer" },
            yearsAgo: { type: "integer" },
            listenCount: { type: "integer" },
            tracks: counted(),
          },
        },
      },
    },
  ),
  "/users/{userName}/albums/{artistName}/{albumName}": insight(
    "An album page",
    "Totals and how each track of the album was played.",
    [
      pathParam("artistName", "Exact artist name, URL-encoded."),
      pathParam("albumName", "Exact album name, URL-encoded."),
      range,
    ],
    {
      ...rangeProps,
      artist: { type: "string" },
      credit: {
        type: "string",
        description: "The fullest credit of its listens, the artist whose album it is first.",
      },
      album: { type: "string" },
      listenCount: { type: "integer" },
      firstListenedAt: { type: ["integer", "null"] },
      lastListenedAt: { type: ["integer", "null"] },
      tracks: {
        type: "array",
        items: {
          type: "object",
          properties: {
            trackName: { type: "string" },
            listenCount: { type: "integer" },
            firstListenedAt: { type: "integer" },
            lastListenedAt: { type: "integer" },
          },
        },
      },
    },
  ),
  "/users/{userName}/tracks/{artistName}/{trackName}": insight(
    "A track page",
    "Totals, first and last listen, and plays per month, or per day too.",
    [
      pathParam("artistName", "Exact artist name, URL-encoded."),
      pathParam("trackName", "Exact track title, URL-encoded."),
      range,
      utcOffsetParam,
      q(
        "granularity",
        { enum: ["day", "month"], default: "month" },
        "`day` also fills `byDay`, for a short range.",
      ),
    ],
    {
      ...rangeProps,
      artist: { type: "string" },
      credit: {
        type: "string",
        description: "The fullest credit of its listens, the artist whose track it is first.",
      },
      track: { type: "string" },
      album: {
        type: ["string", "null"],
        description: "The album its listens name, as the rankings give it; null when none does.",
      },
      listenCount: { type: "integer" },
      firstListenedAt: { type: ["integer", "null"] },
      lastListenedAt: { type: ["integer", "null"] },
      byMonth: {
        type: "array",
        items: {
          type: "object",
          properties: { period: { type: "string" }, listenCount: { type: "integer" } },
        },
      },
      byDay: {
        type: "array",
        description:
          "Plays per local day (`2026-12-03`), days without a listen omitted; empty unless `granularity=day`.",
        items: {
          type: "object",
          properties: { period: { type: "string" }, listenCount: { type: "integer" } },
        },
      },
    },
  ),
  "/users/{userName}/artists/{artistName}/timeline": insight(
    "An artist over time",
    "Plays of one artist per week, month or year.",
    [
      pathParam("artistName", "Exact artist name, URL-encoded."),
      range,
      granularityParam,
      utcOffsetParam,
    ],
    {
      ...rangeProps,
      artist: { type: "string" },
      granularity: { type: "string" },
      periods: {
        type: "array",
        items: {
          type: "object",
          properties: { period: { type: "string" }, listenCount: { type: "integer" } },
        },
      },
    },
  ),
};

const baseDocument = {
  openapi: "3.1.0",
  info: {
    title: "Scrobbler API",
    version: "1.0.0",
    description:
      "Native JSON API of the scrobbler. The ListenBrainz-compatible API is also served under /1 for existing clients.",
    license: { name: "AGPL-3.0-only", identifier: "AGPL-3.0-only" },
  },
  servers: [{ url: "/v1" }],
  components: {
    securitySchemes: {
      token: {
        type: "http",
        scheme: "bearer",
        description: "A user token (Better Auth API key). `Authorization: Token <key>` works too.",
      },
      session: { type: "apiKey", in: "cookie", name: "better-auth.session_token" },
    },
    schemas: {
      ArtistMoment: {
        type: "object",
        description:
          "What an artist's page said over all time when it was frozen. A copy: later listens change nothing in it.",
        properties: {
          id: { type: "integer" },
          artist: { type: "string" },
          capturedAt: { type: "integer", description: "When it was frozen, in Unix seconds." },
          photo: {
            type: ["string", "null"],
            description: "Address of the picture kept with it, on this instance.",
          },
          listenCount: { type: "integer" },
          trackCount: { type: "integer", description: "Distinct tracks heard." },
          firstListenedAt: { type: ["integer", "null"] },
          firstTrack: { type: ["string", "null"] },
          lastListenedAt: { type: ["integer", "null"] },
          lastTrack: { type: ["string", "null"] },
          topTracks: {
            type: "array",
            description: "The most played tracks then, most played first.",
            items: {
              type: "object",
              properties: {
                artist: { type: "string", description: "The track's credit." },
                track: { type: "string" },
                album: { type: ["string", "null"] },
                listenCount: { type: "integer" },
              },
            },
          },
        },
      },
      Me: {
        type: "object",
        properties: {
          userName: { type: "string" },
          listenCount: { type: "integer" },
          createdAt: { type: "integer" },
          private: { type: "boolean" },
          owner: {
            type: "boolean",
            description: "True for the instance owner (the first account).",
          },
        },
      },
      Instance: {
        type: "object",
        properties: {
          signupOpen: {
            type: "boolean",
            description: "Whether new accounts can be created right now.",
          },
          owner: {
            type: ["string", "null"],
            description:
              "User name of the instance owner (the first account); null before it exists.",
          },
        },
      },
      InstanceSettings: {
        type: "object",
        properties: {
          signupOpen: {
            type: "boolean",
            description: "Whether new accounts can be created right now.",
          },
          hasUsers: { type: "boolean", description: "False until the first account exists." },
        },
      },
      Error: {
        type: "object",
        required: ["code", "error"],
        properties: { code: { type: "integer" }, error: { type: "string" } },
      },
      Mbids: {
        type: "object",
        properties: {
          recording: { type: ["string", "null"], format: "uuid" },
          release: { type: ["string", "null"], format: "uuid" },
          artists: { type: "array", items: { type: "string", format: "uuid" } },
        },
      },
      Track: {
        type: "object",
        required: ["artist", "track"],
        properties: {
          artist: { type: "string" },
          track: { type: "string" },
          album: { type: ["string", "null"] },
          durationMs: { type: ["integer", "null"], minimum: 1 },
          mbids: ref("Mbids"),
          extra: {
            type: "object",
            additionalProperties: true,
            description: "Free-form data kept with the listen.",
          },
        },
      },
      ListenInput: {
        allOf: [
          ref("Track"),
          {
            type: "object",
            properties: {
              listenedAt: {
                oneOf: [
                  { type: "integer", description: "Unix seconds" },
                  { type: "string", format: "date-time" },
                ],
                description: "Defaults to now.",
              },
            },
          },
        ],
      },
      FavouriteInput: {
        type: "object",
        required: ["artist", "track"],
        properties: {
          artist: { type: "string" },
          track: { type: "string" },
          album: { type: ["string", "null"] },
          mbids: {
            type: "object",
            properties: {
              recording: { type: ["string", "null"] },
              release: { type: ["string", "null"] },
            },
          },
        },
      },
      Favourite: {
        type: "object",
        properties: {
          artist: { type: "string" },
          track: { type: "string" },
          album: { type: ["string", "null"] },
          mbids: {
            type: "object",
            properties: {
              recording: { type: ["string", "null"] },
              release: { type: ["string", "null"] },
            },
          },
          lovedAt: { type: "integer", description: "When it was loved (loved list)." },
          since: { type: "integer", description: "Since when it is the obsession." },
        },
      },
      Listen: {
        allOf: [
          ref("Track"),
          {
            type: "object",
            required: ["id", "listenedAt", "insertedAt"],
            properties: {
              id: { type: "string" },
              listenedAt: { type: "integer" },
              insertedAt: { type: "integer" },
            },
          },
        ],
      },
    },
  },
  paths: {
    ...insightPaths,
    "/me": {
      get: {
        summary: "The signed-in user",
        security: secured,
        responses: { "200": ok("Profile", ref("Me")), "401": errors["401"] },
      },
      patch: {
        summary: "Update the signed-in user's settings",
        description:
          "`private: true` hides the profile: its listens and stats answer 404 to everyone but the owner (with their token or session), exactly as for an unknown user. The track playing now and the last listen stay public.",
        security: secured,
        requestBody: {
          required: true,
          content: json({
            type: "object",
            properties: {
              private: { type: "boolean" },
              accent: { type: ["string", "null"], pattern: "^#[0-9a-fA-F]{6}$" },
            },
          }),
        },
        responses: {
          "200": ok("Updated profile", ref("Me")),
          "400": errors["400"],
          "401": errors["401"],
        },
      },
    },
    "/me/loved": {
      put: {
        summary: "Love a track",
        security: secured,
        requestBody: { required: true, content: json(ref("FavouriteInput")) },
        responses: { "204": ok("Loved"), "400": errors["400"], "401": errors["401"] },
      },
      delete: {
        summary: "Stop loving a track",
        security: secured,
        parameters: [
          q("artist", { type: "string" }, "Artist, exactly as loved."),
          q("track", { type: "string" }, "Title, exactly as loved."),
        ],
        responses: {
          "204": ok("Removed (or was not loved)"),
          "400": errors["400"],
          "401": errors["401"],
        },
      },
    },
    "/me/obsession": {
      put: {
        summary: "Set the current obsession",
        security: secured,
        requestBody: { required: true, content: json(ref("FavouriteInput")) },
        responses: { "204": ok("Set"), "400": errors["400"], "401": errors["401"] },
      },
      delete: {
        summary: "Clear the current obsession",
        security: secured,
        responses: { "204": ok("Cleared"), "401": errors["401"] },
      },
    },
    "/me/obsessions/{id}": {
      delete: {
        summary: "Remove a period from the obsession history",
        security: secured,
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer" } }],
        responses: {
          "204": ok("Removed"),
          "400": errors["400"],
          "401": errors["401"],
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}/lost-artists": {
      get: {
        summary: "Artists a user lost sight of",
        parameters: [userName],
        responses: {
          "200": ok("The artists to decide about", {
            type: "object",
            properties: {
              userName: { type: "string" },
              years: { type: "integer", description: "Years without a listen." },
              minListens: { type: "integer", description: "Fewest listens over all time." },
              remaining: {
                type: "integer",
                description: "Artists still waiting for an answer, `next` included.",
              },
              next: {
                type: ["object", "null"],
                description: "The most played of them, or null when none is left.",
                properties: {
                  artist: { type: "string" },
                  listenCount: { type: "integer" },
                  firstListenedAt: { type: "integer" },
                  firstTrack: { type: "string" },
                  lastListenedAt: { type: "integer" },
                  lastTrack: { type: "string" },
                },
              },
              artists: {
                type: "array",
                description: "All of them, most played first.",
                items: {
                  type: "object",
                  properties: {
                    artist: { type: "string" },
                    listenCount: { type: "integer" },
                    firstListenedAt: { type: "integer" },
                    firstTrack: { type: "string" },
                    lastListenedAt: { type: "integer" },
                    lastTrack: { type: "string" },
                  },
                },
              },
            },
          }),
          "404": errors["404"],
        },
      },
    },
    "/me/artist-choices": {
      put: {
        summary: "Keep an artist you lost sight of, or hide them everywhere",
        security: secured,
        requestBody: {
          required: true,
          content: json({
            type: "object",
            required: ["artist", "choice"],
            properties: {
              artist: { type: "string" },
              choice: { type: "string", enum: ["keep", "hide"] },
            },
          }),
        },
        responses: { "204": ok("Saved"), "400": errors["400"], "401": errors["401"] },
      },
      delete: {
        summary: "Undo a choice",
        security: secured,
        parameters: [
          {
            name: "artist",
            in: "query",
            required: true,
            schema: { type: "string" },
            description: "Exact artist name.",
          },
        ],
        responses: { "204": ok("Undone"), "400": errors["400"], "401": errors["401"] },
      },
    },
    "/users/{userName}/artists/{artistName}/moments": {
      get: {
        summary: "An artist's frozen moments, newest first",
        parameters: [userName, pathParam("artistName", "Exact artist name.")],
        responses: {
          "200": ok("The moments, each one complete", {
            type: "object",
            properties: {
              userName: { type: "string" },
              artist: { type: "string" },
              moments: { type: "array", items: ref("ArtistMoment") },
            },
          }),
          "404": errors["404"],
        },
      },
    },
    "/me/artist-moments": {
      post: {
        summary: "Freeze an artist's page as it is now",
        security: secured,
        requestBody: {
          required: true,
          content: json({
            type: "object",
            required: ["artist"],
            properties: {
              artist: { type: "string" },
              photo: {
                type: ["string", "null"],
                description:
                  "The picture to keep with it: a `/covers?...` address of this instance.",
              },
            },
          }),
        },
        responses: {
          "201": ok("The moment as stored", ref("ArtistMoment")),
          "400": errors["400"],
          "401": errors["401"],
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}/loved": {
      get: {
        summary: "A user's loved tracks, newest first",
        parameters: [
          userName,
          q("limit", { type: "integer", minimum: 1, maximum: 100, default: 50 }),
          q("offset", { type: "integer", minimum: 0, default: 0 }),
        ],
        responses: {
          "200": ok("Loved tracks", {
            type: "object",
            properties: {
              userName: { type: "string" },
              total: { type: "integer" },
              items: { type: "array", items: ref("Favourite") },
            },
          }),
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}/obsession": {
      get: {
        summary: "A user's current obsession",
        parameters: [userName],
        responses: {
          "200": ok("Obsession", {
            type: "object",
            properties: {
              userName: { type: "string" },
              obsession: { oneOf: [ref("Favourite"), { type: "null" }] },
            },
          }),
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}": {
      get: {
        summary: "A profile's public card",
        parameters: [userName],
        responses: {
          "200": ok("Profile", {
            type: "object",
            properties: {
              userName: { type: "string" },
              createdAt: { type: "integer" },
              listenCount: { type: "integer" },
              accent: { type: ["string", "null"] },
            },
          }),
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}/search": {
      get: {
        summary: "Search a user's library",
        parameters: [
          userName,
          {
            name: "q",
            in: "query",
            required: true,
            schema: { type: "string", minLength: 1, maxLength: 100 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 50, default: 10 },
          },
        ],
        responses: {
          "200": ok("Results", {
            type: "object",
            properties: {
              userName: { type: "string" },
              query: { type: "string" },
              artists: {
                type: "array",
                items: {
                  type: "object",
                  properties: { artist: { type: "string" }, listenCount: { type: "integer" } },
                },
              },
              albums: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    artist: { type: "string" },
                    album: { type: "string" },
                    mbids: {
                      type: "object",
                      properties: { release: { type: ["string", "null"] } },
                    },
                    listenCount: { type: "integer" },
                  },
                },
              },
              tracks: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    artist: { type: "string" },
                    track: { type: "string" },
                    album: { type: ["string", "null"] },
                    mbids: {
                      type: "object",
                      properties: { release: { type: ["string", "null"] } },
                    },
                    listenCount: { type: "integer" },
                  },
                },
              },
            },
          }),
          "400": errors["400"],
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}/obsessions": {
      get: {
        summary: "Every obsession a user has had",
        parameters: [
          userName,
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 100, default: 50 },
          },
          { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
        ],
        responses: {
          "200": ok("Obsession history", {
            type: "object",
            properties: {
              userName: { type: "string" },
              total: { type: "integer" },
              longest: {
                oneOf: [
                  {
                    allOf: [
                      ref("Favourite"),
                      {
                        type: "object",
                        properties: {
                          id: { type: "integer" },
                          until: { type: ["integer", "null"] },
                        },
                      },
                    ],
                  },
                  { type: "null" },
                ],
                description: "The obsession kept longest; an open one counts up to now.",
              },
              items: {
                type: "array",
                items: {
                  allOf: [
                    ref("Favourite"),
                    {
                      type: "object",
                      properties: {
                        id: { type: "integer", description: "To delete this period." },
                        until: {
                          type: ["integer", "null"],
                          description: "When it was replaced or cleared; null while current.",
                        },
                      },
                    },
                  ],
                },
              },
            },
          }),
          "404": errors["404"],
        },
      },
    },
    "/instance": {
      get: {
        summary: "Whether sign-up is open",
        responses: { "200": ok("Public settings", ref("Instance")) },
      },
      patch: {
        summary: "Change instance settings (owner only)",
        security: secured,
        requestBody: {
          required: true,
          content: json({ type: "object", properties: { signupOpen: { type: "boolean" } } }),
        },
        responses: {
          "200": ok("Updated settings", ref("InstanceSettings")),
          "400": errors["400"],
          "401": errors["401"],
          "403": ok("Not the owner", ref("Error")),
        },
      },
    },
    "/instance/settings": {
      get: {
        summary: "Instance settings (owner only)",
        security: secured,
        responses: {
          "200": ok("Settings", ref("InstanceSettings")),
          "401": errors["401"],
          "403": ok("Not the owner", ref("Error")),
        },
      },
    },
    "/listens": {
      post: {
        summary: "Submit up to 1000 listens",
        description:
          "Idempotent: a listen identical to one already stored (same user, same `listenedAt`, same `track`) is ignored, " +
          "so clients can safely resend after a network failure. `accepted` counts the listens received, `inserted` " +
          "the new ones (a full resend answers `inserted: 0`).",
        security: secured,
        requestBody: {
          required: true,
          content: json({
            type: "object",
            required: ["listens"],
            properties: {
              listens: { type: "array", minItems: 1, maxItems: 1000, items: ref("ListenInput") },
            },
          }),
        },
        responses: {
          "200": ok("Stored", {
            type: "object",
            properties: { accepted: { type: "integer" }, inserted: { type: "integer" } },
          }),
          "400": errors["400"],
          "401": errors["401"],
        },
      },
    },
    "/listens/{listenedAt}/{id}": {
      delete: {
        summary: "Delete one listen",
        security: secured,
        parameters: [
          { name: "listenedAt", in: "path", required: true, schema: { type: "integer" } },
          { name: "id", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: { "204": ok("Deleted (or already absent)"), "401": errors["401"] },
      },
    },
    "/now-playing": {
      put: {
        summary: "Set what is playing now",
        description:
          'Replaces the previous entry. It expires on its own, so a closed player does not stay "playing" forever: ' +
          "after `durationMs` when given (capped at 1 hour), otherwise after 8 minutes (ListenBrainz's default). " +
          "Now-playing is not a listen: submit the listen to `/listens` when the track is done.",
        security: secured,
        requestBody: { required: true, content: json(ref("Track")) },
        responses: { "204": ok("Set"), "400": errors["400"], "401": errors["401"] },
      },
    },
    "/users/{userName}/listens": {
      get: {
        summary: "A user's listens, newest first",
        parameters: [
          userName,
          {
            name: "before",
            in: "query",
            schema: { type: "integer" },
            description: "Only listens strictly older (Unix seconds).",
          },
          {
            name: "after",
            in: "query",
            schema: { type: "integer" },
            description: "Only listens strictly newer (Unix seconds).",
          },
          { name: "limit", in: "query", schema: { type: "integer", default: 25, maximum: 1000 } },
          {
            name: "includeHidden",
            in: "query",
            schema: { type: "boolean", default: false },
            description:
              "Also the listens of artists the user hid. Only for the user's own token or session (403 otherwise).",
          },
        ],
        responses: {
          "403": ok("Not the user", ref("Error")),
          "200": ok("Page", {
            type: "object",
            properties: {
              userName: { type: "string" },
              count: { type: "integer" },
              listens: { type: "array", items: ref("Listen") },
              oldestListenedAt: { type: ["integer", "null"] },
              latestListenedAt: { type: ["integer", "null"] },
              next: {
                type: ["integer", "null"],
                description: "Pass as `before` for the next page.",
              },
            },
          }),
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}/now-playing": {
      get: {
        summary: "What a user is playing now",
        parameters: [userName],
        responses: {
          "200": ok("Now playing", {
            type: "object",
            properties: {
              userName: { type: "string" },
              nowPlaying: { oneOf: [ref("Track"), { type: "null" }] },
            },
          }),
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}/stats/activity": {
      get: {
        summary: "Listens per day, week, month or year, for a chart",
        description:
          "`granularity=day` (default) returns `days`, where every day of the range is present (0 when nothing was played; `all_time` starts at the first listen). `week`, `month` and `year` return `periods` with only the periods that have listens.",
        parameters: [
          userName,
          range,
          q("granularity", { enum: ["day", "week", "month", "year"], default: "day" }),
          {
            name: "utcOffset",
            in: "query",
            schema: { type: "integer", minimum: -720, maximum: 840, default: 0 },
            description:
              "Minutes to add to UTC to cut days at local midnight (Paris: 60 in winter, 120 in summer).",
          },
        ],
        responses: {
          "200": ok("Activity", {
            type: "object",
            properties: {
              range: { type: "string" },
              from: { type: "integer" },
              to: { type: "integer" },
              utcOffset: { type: "integer" },
              granularity: { type: "string" },
              periods: {
                type: "array",
                items: {
                  type: "object",
                  properties: { period: { type: "string" }, listenCount: { type: "integer" } },
                },
              },
              lastUpdated: { type: "integer" },
              days: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    date: { type: "string", format: "date" },
                    listenCount: { type: "integer" },
                  },
                },
              },
            },
          }),
          "400": errors["400"],
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}/stats/summary": {
      get: {
        summary: "Totals, busiest day, listening time and averages",
        description:
          "`listeningTime.totalMs` adds up durations sent by clients (`durationMs`); a listen without one counts as the same track's other listens in the range, else as the range's average listen. `listensWithDuration` says how many were measured.",
        parameters: [userName, range, utcOffsetParam],
        responses: {
          "200": ok("Summary", {
            type: "object",
            properties: {
              range: { type: "string" },
              from: { type: "integer" },
              to: { type: "integer" },
              listenCount: { type: "integer" },
              artistCount: { type: "integer" },
              recordingCount: { type: "integer", description: "Distinct artist + title pairs." },
              releaseCount: { type: "integer", description: "Distinct artist + album pairs." },
              firstListenedAt: { type: ["integer", "null"] },
              lastListenedAt: { type: ["integer", "null"] },
              activeDays: { type: "integer" },
              averagePerDay: { type: "number" },
              averagePerActiveDay: { type: "number" },
              busiestDay: {
                type: ["object", "null"],
                properties: { date: { type: "string" }, listenCount: { type: "integer" } },
              },
              listeningTime: {
                type: "object",
                properties: {
                  totalMs: { type: "integer" },
                  listensWithDuration: { type: "integer" },
                },
              },
              lastUpdated: { type: "integer" },
            },
          }),
          "400": errors["400"],
          "404": errors["404"],
        },
      },
    },
    "/users/{userName}/artists/{artistName}": {
      get: {
        summary: "An artist's page: totals, most played tracks and albums",
        parameters: [
          userName,
          {
            name: "artistName",
            in: "path",
            required: true,
            schema: { type: "string" },
            description: "Exact artist name, URL-encoded.",
          },
          range,
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 25, maximum: 1000 },
            description:
              "How many tracks and how many albums to return: up to 1000, for the whole list.",
          },
        ],
        responses: {
          "200": ok("Artist", {
            type: "object",
            properties: {
              range: { type: "string" },
              from: { type: "integer" },
              to: { type: "integer" },
              artist: { type: "string" },
              mbids: { type: "array", items: { type: "string", format: "uuid" } },
              listenCount: { type: "integer" },
              trackCount: { type: "integer" },
              firstListenedAt: { type: ["integer", "null"] },
              firstTrack: {
                type: ["string", "null"],
                description: "Title of the track heard at `firstListenedAt`.",
              },
              lastListenedAt: { type: ["integer", "null"] },
              lastTrack: {
                type: ["string", "null"],
                description: "Title of the track heard at `lastListenedAt`.",
              },
              lastUpdated: { type: "integer" },
              albumCount: { type: "integer" },
              albums: {
                type: "array",
                description:
                  "This artist's albums in the range, most played first (up to `limit`).",
                items: {
                  type: "object",
                  properties: {
                    artist: {
                      type: "string",
                      description: "The artist whose album it is: another one on a guest's page.",
                    },
                    album: { type: "string" },
                    releaseMbid: { type: ["string", "null"] },
                    listenCount: { type: "integer" },
                    trackCount: { type: "integer" },
                    firstListenedAt: { type: "integer" },
                    lastListenedAt: { type: "integer" },
                  },
                },
              },
              topTracks: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    artist: {
                      type: "string",
                      description:
                        "The track's fullest credit, the artist whose track it is first.",
                    },
                    track: { type: "string" },
                    album: { type: ["string", "null"] },
                    recordingMbid: { type: ["string", "null"] },
                    listenCount: { type: "integer" },
                  },
                },
              },
            },
          }),
          "404": ok("Unknown user, or no listen of this artist in the range", ref("Error")),
        },
      },
    },
    "/users/{userName}/stats/{entity}": {
      get: {
        summary: "Top artists, recordings or releases",
        parameters: [
          userName,
          {
            name: "entity",
            in: "path",
            required: true,
            schema: { enum: ["artists", "recordings", "releases"] },
          },
          range,
          { name: "limit", in: "query", schema: { type: "integer", default: 25, maximum: 100 } },
          { name: "offset", in: "query", schema: { type: "integer", default: 0 } },
        ],
        responses: {
          "200": ok("Stats", {
            type: "object",
            properties: {
              entity: { type: "string" },
              range: { type: "string" },
              from: { type: "integer" },
              to: { type: "integer" },
              total: { type: "integer" },
              offset: { type: "integer" },
              lastUpdated: { type: "integer" },
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    artist: { type: "string" },
                    track: { type: ["string", "null"] },
                    album: { type: ["string", "null"] },
                    mbids: ref("Mbids"),
                    listenCount: { type: "integer" },
                  },
                },
              },
            },
          }),
          "400": errors["400"],
          "404": errors["404"],
        },
      },
    },
  },
} as const;

/** The served document: shapes from above, documentation from openapi-docs.ts. */
export const openApiDocument = enrich(baseDocument);
