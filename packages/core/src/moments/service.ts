/**
 * Frozen moments ("Figer ce moment"): a read-only copy of what an artist's page says over all time, taken when the
 * owner asks. The figures are copied, never recomputed: later listens change nothing in a moment.
 */
import type { ArtistMoment, User } from "@scrobbler/types";
import { splitArtistCredit } from "../artists/credits.ts";
import { ApiError } from "../errors/index.ts";
import type { ArtistChoiceRepository, ArtistMomentRepository, Clock } from "../ports/index.ts";
import type { StatsService } from "../stats/service.ts";

/** Tracks a moment keeps, most played first. */
export const MOMENT_TOP_TRACKS = 10;
/** Moments one artist can have; the list answers all of them at once. */
export const MAX_MOMENTS_PER_ARTIST = 100;

const MAX_NAME = 512;
const MAX_PHOTO = 2048;

function artistName(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw ApiError.badRequest("artist is required.");
  if (value.length > MAX_NAME) throw ApiError.badRequest("artist is too long.");
  return value.trim();
}

/** Only a picture this instance serves itself (`/covers?...`) is kept; anything else is no photo. */
function ownPicture(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || value.length > MAX_PHOTO || !value.startsWith("/covers?"))
    throw ApiError.badRequest("photo must be a /covers address.");
  return value;
}

export class ArtistMomentService {
  constructor(
    private readonly stats: StatsService,
    private readonly moments: ArtistMomentRepository,
    private readonly choices: ArtistChoiceRepository,
    private readonly clock: Clock,
  ) {}

  /** Copies the artist's page over all time. 404 when the user never played them (or hid them). */
  async capture(user: User, artist: unknown, photo: unknown): Promise<ArtistMoment> {
    const name = artistName(artist);
    const picture = ownPicture(photo);
    const [page, existing] = await Promise.all([
      // Exact: a copy that is kept must not be the page as it was before the last listens.
      this.stats.artist(user, name, {
        range: "all_time",
        count: String(MOMENT_TOP_TRACKS),
        exact: true,
      }),
      this.moments.list(user.id, name, MAX_MOMENTS_PER_ARTIST),
    ]);
    if (existing.length >= MAX_MOMENTS_PER_ARTIST)
      throw ApiError.badRequest(`An artist has at most ${MAX_MOMENTS_PER_ARTIST} moments.`);
    const a = page.data;
    return this.moments.add(user.id, {
      // The name asked for: the one the page has in its address, and the one its moments are listed under.
      artistName: name,
      capturedAt: this.clock(),
      photo: picture,
      listenCount: a.listenCount,
      trackCount: a.trackCount,
      firstListenedAt: a.firstListenedAt,
      firstTrack: a.firstTrack,
      lastListenedAt: a.lastListenedAt,
      lastTrack: a.lastTrack,
      topTracks: a.topTracks.slice(0, MOMENT_TOP_TRACKS).map((t) => ({
        artist: t.creditName,
        track: t.trackName,
        album: t.releaseName,
        listenCount: t.listenCount,
      })),
    });
  }

  /**
   * One artist's moments, newest first, as they were captured. Like every read that names an artist, it leaves out
   * hidden ones: none of a hidden artist's moments, and no track whose credit names a hidden artist.
   */
  async list(user: User, artist: string): Promise<ArtistMoment[]> {
    const [moments, choices] = await Promise.all([
      this.moments.list(user.id, artist, MAX_MOMENTS_PER_ARTIST),
      this.choices.all(user.id),
    ]);
    const hidden = (name: string) => choices.get(name) === "hidden";
    if (moments.length === 0 || hidden(artist)) return [];
    return moments.map((m) => ({
      ...m,
      topTracks: m.topTracks.filter(
        (t) => !hidden(t.artist) && !splitArtistCredit(t.artist).some(hidden),
      ),
    }));
  }
}
