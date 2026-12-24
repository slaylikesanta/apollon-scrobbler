/** Minimal in-memory `Repositories` used to test services without a database. */
import type {
  ArtistChoice,
  ArtistMoment,
  FavouriteTrack,
  PlayingNow,
  StoredListen,
  TopRow,
  User,
} from "@scrobbler/types";
import type { InsightsRepository, Repositories, TokenVerifier, TrackCredit } from "../src/index.ts";
import { namesMore, splitArtistCredit } from "../src/index.ts";

/** Raw token -> account id, standing in for the identity provider. */
export function fakeVerifier(tokens: Map<string, string>): TokenVerifier {
  return { verify: async (raw) => tokens.get(raw) ?? null };
}

export function fakeRepositories(): Repositories & { _listens: StoredListen[] } {
  const users: (User & { authUserId: string })[] = [];
  const settings = new Map<string, string>();
  const aliases = new Map<string, string>();
  const spellings = new Map<string, string>();
  const creditOrders = new Map<string, string>();
  const albumNames = new Map<string, string>();
  const trackNames = new Map<string, string>();
  const trackCredits = new Map<string, TrackCredit>();
  /** Bumped by every listen change, like users.data_version. */
  const version = { n: 0 };
  const listens: StoredListen[] = [];
  const playing = new Map<number, PlayingNow>();
  const imports = new Map<string, number>();
  const choices = new Map<number, Map<string, ArtistChoice>>();
  const moments: (ArtistMoment & { userId: number })[] = [];

  const loved = new Map<string, FavouriteTrack>();
  const obsessions = new Map<number, FavouriteTrack>();
  const history: (FavouriteTrack & { id: number; userId: number; endedAt: number | null })[] = [];
  let nextPeriodId = 1;
  const lovedKey = (userId: number, artist: string, track: string) =>
    `${userId}\u0000${artist}\u0000${track}`;
  return {
    _listens: listens,
    favourites: {
      async love(userId, t) {
        loved.set(lovedKey(userId, t.artistName, t.trackName), t);
      },
      async unlove(userId, artist, track) {
        loved.delete(lovedKey(userId, artist, track));
      },
      async lovedAt(userId, artist, track) {
        return loved.get(lovedKey(userId, artist, track))?.at ?? null;
      },
      async loved(userId, limit, offset) {
        const mine = [...loved.entries()]
          .filter(([k]) => k.startsWith(`${userId}\u0000`))
          .map(([, t]) => t)
          .sort((a, b) => b.at - a.at);
        return { items: mine.slice(offset, offset + limit), total: mine.length };
      },
      async setObsession(userId, t, at) {
        const current = obsessions.get(userId);
        if (
          t &&
          current &&
          current.artistName === t.artistName &&
          current.trackName === t.trackName
        ) {
          obsessions.set(userId, t);
          return;
        }
        // Same rules as the SQL adapter: under a minute leaves no trace, coming back within 10 min resumes.
        for (let i = history.length - 1; i >= 0; i--) {
          const p = history[i]!;
          if (p.userId !== userId || p.endedAt !== null) continue;
          if (at - p.at < 60) history.splice(i, 1);
          else p.endedAt = at;
        }
        if (!t) {
          obsessions.delete(userId);
          return;
        }
        obsessions.set(userId, t);
        const last = history.filter((p) => p.userId === userId).at(-1);
        if (
          last &&
          last.artistName === t.artistName &&
          last.trackName === t.trackName &&
          last.endedAt !== null &&
          last.endedAt >= at - 600
        ) {
          last.endedAt = null;
          return;
        }
        history.push({ ...t, id: nextPeriodId++, userId, endedAt: null });
      },
      async deleteObsessionPeriod(userId, id) {
        const i = history.findIndex((p) => p.userId === userId && p.id === id);
        if (i < 0) return false;
        history.splice(i, 1);
        return true;
      },
      async obsessionHistory(userId, limit, offset, now) {
        const mine = history.filter((p) => p.userId === userId).reverse();
        const strip = ({ userId: _u, ...p }: (typeof history)[number]) => p;
        const longest = [...mine].sort(
          (a, b) => (b.endedAt ?? now) - b.at - ((a.endedAt ?? now) - a.at),
        )[0];
        return {
          items: mine.slice(offset, offset + limit).map(strip),
          total: mine.length,
          longest: longest ? strip(longest) : null,
        };
      },
      async obsession(userId) {
        return obsessions.get(userId) ?? null;
      },
    },
    users: {
      async findByName(name) {
        const u = users.find((x) => x.name.toLowerCase() === name.toLowerCase());
        return u
          ? {
              id: u.id,
              name: u.name,
              createdAt: u.createdAt,
              listenCount: listens.filter((l) => l.userId === u.id).length,
              isPrivate: u.isPrivate,
              dataVersion: version.n,
              hiddenVersion: u.hiddenVersion,
              accent: u.accent ?? null,
            }
          : null;
      },
      async findByAuthId(authUserId) {
        const u = users.find((x) => x.authUserId === authUserId);
        return u
          ? {
              id: u.id,
              name: u.name,
              createdAt: u.createdAt,
              listenCount: u.listenCount,
              isPrivate: u.isPrivate,
              dataVersion: version.n,
              hiddenVersion: u.hiddenVersion,
              accent: u.accent ?? null,
            }
          : null;
      },
      async create(authUserId, name, createdAt) {
        if (
          users.some(
            (u) => u.name.toLowerCase() === name.toLowerCase() || u.authUserId === authUserId,
          )
        )
          return null;
        const user = {
          id: users.length + 1,
          name,
          createdAt,
          listenCount: 0,
          isPrivate: false,
          dataVersion: version.n,
          hiddenVersion: 0,
          accent: null,
        };
        users.push({ ...user, authUserId });
        return user;
      },
      async setAccent(userId, accent) {
        const u = users.find((x) => x.id === userId);
        if (!u) return null;
        u.accent = accent;
        const { authUserId: _a, ...user } = u;
        return { ...user };
      },
      async setPrivate(userId, isPrivate) {
        const u = users.find((x) => x.id === userId);
        if (!u) return null;
        u.isPrivate = isPrivate;
        const { authUserId: _a, ...user } = u;
        return { ...user };
      },
    },
    listens: {
      async insertMany(userId, rows, insertedAt) {
        let n = 0;
        for (const r of rows) {
          if (
            listens.some(
              (l) =>
                l.userId === userId && l.listenedAt === r.listenedAt && l.trackName === r.trackName,
            )
          )
            continue;
          listens.push({ ...r, userId, insertedAt });
          n++;
          version.n++;
        }
        return n;
      },
      async page({ userId, minTs, maxTs, limit }) {
        const mine = listens
          .filter((l) => l.userId === userId)
          .sort((a, b) => b.listenedAt - a.listenedAt);
        let sel = mine.filter(
          (l) =>
            (maxTs === undefined || l.listenedAt < maxTs) &&
            (minTs === undefined || l.listenedAt > minTs),
        );
        sel = maxTs === undefined && minTs !== undefined ? sel.slice(-limit) : sel.slice(0, limit);
        return {
          listens: sel,
          latestListenTs: mine[0]?.listenedAt ?? null,
          oldestListenTs: mine.at(-1)?.listenedAt ?? null,
        };
      },
      async delete(userId, listenedAt, msid) {
        const i = listens.findIndex(
          (l) => l.userId === userId && l.listenedAt === listenedAt && l.recordingMsid === msid,
        );
        if (i < 0) return false;
        listens.splice(i, 1);
        version.n++;
        return true;
      },
    },
    // Who is hidden is only recorded here: leaving them out of reads is SQL, tested in db-d1.
    choices: {
      async all(userId) {
        return new Map(choices.get(userId));
      },
      async set(userId, artist, choice) {
        const mine = choices.get(userId) ?? new Map<string, ArtistChoice>();
        if ((mine.get(artist) === "hidden") !== (choice === "hidden"))
          users.find((u) => u.id === userId)!.hiddenVersion++;
        choices.set(userId, mine.set(artist, choice));
      },
      async clear(userId, artist) {
        const mine = choices.get(userId);
        if (mine?.get(artist) === "hidden") users.find((u) => u.id === userId)!.hiddenVersion++;
        mine?.delete(artist);
      },
    },
    moments: {
      async add(userId, moment) {
        const stored = { ...moment, id: moments.length + 1, userId };
        moments.push(stored);
        return { ...moment, id: stored.id };
      },
      async list(userId, artist, limit) {
        return moments
          .filter((m) => m.userId === userId && m.artistName === artist)
          .sort((a, b) => b.capturedAt - a.capturedAt || b.id - a.id)
          .slice(0, limit)
          .map(({ userId: _userId, ...rest }) => rest);
      },
    },
    playingNow: {
      async set(entry) {
        playing.set(entry.userId, entry);
      },
      async get(userId, now) {
        const e = playing.get(userId);
        return e && e.expiresAt > now ? e : null;
      },
    },
    imports: {
      async getLatest(userId, service) {
        return imports.get(`${userId}:${service}`) ?? 0;
      },
      async setLatest(userId, service, ts) {
        imports.set(`${userId}:${service}`, ts);
      },
    },
    // Insights are SQL-heavy: they are tested against the real schema in db-d1 and apps/api, not faked here.
    search: {
      // Simple stand-in for the SQL (which is tested in db-d1 and apps/api): substring match, most listened first.
      async search(userId, text, limit) {
        const has = (v: string | null) =>
          v !== null && v.toLowerCase().includes(text.toLowerCase());
        const tally = (keys: string[]) => {
          const m = new Map<string, number>();
          for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
          return [...m].sort((a, b) => b[1] - a[1]).slice(0, limit);
        };
        const mine = listens.filter((l) => l.userId === userId);
        return {
          artists: tally(mine.filter((l) => has(l.artistName)).map((l) => l.artistName)).map(
            ([artistName, listenCount]) => ({
              artistName,
              listenCount,
            }),
          ),
          albums: [],
          tracks: tally(
            mine.filter((l) => has(l.trackName)).map((l) => `${l.artistName}\u0000${l.trackName}`),
          ).map(([k, listenCount]) => {
            const [artistName, trackName] = k.split("\u0000") as [string, string];
            return { artistName, trackName, releaseName: null, releaseMbid: null, listenCount };
          }),
        };
      },
    },
    artists: {
      async known(userId, names) {
        return new Set(
          names.filter((n) => listens.some((l) => l.userId === userId && l.artistName === n)),
        );
      },
      async aliases(names) {
        return new Map(
          names.flatMap((n) => (aliases.has(n) ? [[n, aliases.get(n)!] as [string, string]] : [])),
        );
      },
      async learnAliases(pairs) {
        for (const [a, b] of pairs) if (!aliases.has(a)) aliases.set(a, b);
      },
      async renameAlbum(userId, [a, k], artist, from, to) {
        albumNames.set(`${a}\u0000${k}`, to);
        for (const l of listens)
          if (
            l.userId === userId &&
            l.releaseName === from &&
            (l.artistName === artist || splitArtistCredit(l.artistName).includes(artist))
          )
            l.releaseName = to;
      },
      async renameTracks(userId, renames) {
        for (const { key, artist, from, to } of renames) {
          trackNames.set(key.join("\u0000"), to);
          for (const l of listens)
            if (
              l.userId === userId &&
              l.trackName === from &&
              splitArtistCredit(l.artistName)[0] === artist
            )
              l.trackName = to;
        }
      },
      // The guards (same album, no version kept apart) are SQL, tested in db-d1.
      async learnCredits(userId, found) {
        const out = new Map<string, TrackCredit>();
        for (const { key, track, credit, albumKey } of found) {
          const partial = listens.filter(
            (l) => l.userId === userId && l.trackName === track && namesMore(credit, l.artistName),
          );
          for (const l of partial) l.artistName = credit;
          const id = key.join("\u0000");
          trackCredits.set(id, { credit, albumKey: partial.length ? null : albumKey });
          out.set(id, trackCredits.get(id)!);
        }
        return out;
      },
      async albumHasTrack(userId, artist, album, track) {
        return listens.some(
          (l) =>
            l.userId === userId &&
            l.releaseName === album &&
            l.trackName === track &&
            (l.artistName === artist || splitArtistCredit(l.artistName).includes(artist)),
        );
      },
      async albumsOf(userId, tracks) {
        const out = new Map<string, string>();
        for (const [artist, track] of tracks) {
          const albums = new Set(
            listens
              .filter(
                (l) =>
                  l.userId === userId &&
                  l.artistName === artist &&
                  l.trackName === track &&
                  l.releaseName,
              )
              .map((l) => l.releaseName!),
          );
          if (albums.size === 1) out.set(`${artist}\u0000${track}`, [...albums][0]!);
        }
        return out;
      },
      async names(artists, albums, credits = [], tracks = [], songs = []) {
        for (const [a, k, name] of tracks)
          if (!trackNames.has(`${a}\u0000${k}`)) trackNames.set(`${a}\u0000${k}`, name);
        for (const [k, c] of credits) if (!creditOrders.has(k)) creditOrders.set(k, c);
        for (const [k, a] of artists) if (!spellings.has(k)) spellings.set(k, a);
        for (const [a, k, name] of albums)
          if (!albumNames.has(`${a}\u0000${k}`)) albumNames.set(`${a}\u0000${k}`, name);
        return {
          artists: new Map(artists.map(([k]) => [k, spellings.get(k)!])),
          albums: new Map(
            albums.map(([a, k]) => [`${a}\u0000${k}`, albumNames.get(`${a}\u0000${k}`)!]),
          ),
          tracks: new Map(
            tracks.map(([a, k]) => [`${a}\u0000${k}`, trackNames.get(`${a}\u0000${k}`)!]),
          ),
          credits: new Map(credits.map(([k]) => [k, creditOrders.get(k)!])),
          songs: new Map(
            songs.flatMap(([a, k]) => {
              const id = `${a}\u0000${k}`;
              const c = trackCredits.get(id);
              return c ? [[id, c] as const] : [];
            }),
          ),
        };
      },
      async albumsStartingWith(userId, name) {
        const seen = new Map<string, { artist: string; album: string }>();
        for (const l of listens)
          if (l.userId === userId && l.artistName !== name && l.releaseName?.startsWith(name))
            seen.set(`${l.artistName}\u0000${l.releaseName}`, {
              artist: l.artistName,
              album: l.releaseName,
            });
        return [...seen.values()].slice(0, 20);
      },
    },
    instance: {
      async hasUsersAndSetting(key) {
        return [users.length > 0, settings.get(key) ?? null];
      },
      async setSetting(key, value) {
        settings.set(key, value);
      },
      async owner() {
        const first = users[0];
        return first ? { id: first.id, name: first.name } : null;
      },
    },
    insights: new Proxy({} as InsightsRepository, {
      get: () => () => Promise.reject(new Error("insights are not faked")),
    }),
    stats: {
      async activity({ userId, window, utcOffsetSeconds }) {
        const days = new Map<number, number>();
        for (const l of listens) {
          if (l.userId !== userId || l.listenedAt < window.fromTs || l.listenedAt > window.toTs)
            continue;
          const day = Math.floor((l.listenedAt + utcOffsetSeconds) / 86_400);
          days.set(day, (days.get(day) ?? 0) + 1);
        }
        return [...days]
          .sort((a, b) => a[0] - b[0])
          .map(([day, listenCount]) => ({ day, listenCount }));
      },
      async summary(userId, window) {
        const mine = listens.filter(
          (l) =>
            l.userId === userId && l.listenedAt >= window.fromTs && l.listenedAt <= window.toTs,
        );
        const times = mine.map((l) => l.listenedAt);
        return {
          listenCount: mine.length,
          artistCount: new Set(mine.map((l) => l.artistName)).size,
          recordingCount: new Set(mine.map((l) => `${l.artistName}|${l.trackName}`)).size,
          releaseCount: new Set(
            mine.filter((l) => l.releaseName).map((l) => `${l.artistName}|${l.releaseName}`),
          ).size,
          firstListenedAt: times.length ? Math.min(...times) : null,
          lastListenedAt: times.length ? Math.max(...times) : null,
        };
      },
      async artist({ userId, artistName, window, limit }) {
        const mine = listens.filter(
          (l) =>
            l.userId === userId &&
            l.artistName === artistName &&
            l.listenedAt >= window.fromTs &&
            l.listenedAt <= window.toTs,
        );
        if (mine.length === 0) return null;
        const byTrack = new Map<string, number>();
        for (const l of mine) byTrack.set(l.trackName, (byTrack.get(l.trackName) ?? 0) + 1);
        const tracks = [...byTrack].sort((a, b) => b[1] - a[1]);
        return {
          artistName,
          artistMbids: [],
          listenCount: mine.length,
          trackCount: tracks.length,
          albumCount: 0,
          albums: [],
          firstListenedAt: Math.min(...mine.map((l) => l.listenedAt)),
          lastListenedAt: Math.max(...mine.map((l) => l.listenedAt)),
          firstTrack: [...mine].sort((a, b) => a.listenedAt - b.listenedAt)[0]!.trackName,
          lastTrack: [...mine].sort((a, b) => b.listenedAt - a.listenedAt)[0]!.trackName,
          topTracks: tracks.slice(0, limit).map(([trackName, listenCount]) => ({
            creditName: artistName,
            trackName,
            releaseName: null,
            recordingMbid: null,
            listenCount,
          })),
        };
      },
      async top({ userId, window, limit, offset }) {
        const counts = new Map<string, TopRow>();
        for (const l of listens) {
          if (l.userId !== userId || l.listenedAt < window.fromTs || l.listenedAt > window.toTs)
            continue;
          const row = counts.get(l.artistName) ?? {
            artistName: l.artistName,
            artistMbids: [],
            trackName: null,
            releaseName: null,
            recordingMbid: null,
            releaseMbid: null,
            listenCount: 0,
          };
          row.listenCount++;
          counts.set(l.artistName, row);
        }
        const rows = [...counts.values()].sort((a, b) => b.listenCount - a.listenCount);
        return { rows: rows.slice(offset, offset + limit), total: rows.length };
      },
    },
  };
}
