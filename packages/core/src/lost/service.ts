/**
 * Artists lost sight of ("Perdus de vue"): played a fair amount once, not at all for years. The owner goes through
 * them, one at a time or from the whole list, and keeps each one or hides it everywhere.
 */
import type { ArtistChoice, LostArtist, User } from "@scrobbler/types";
import { ApiError } from "../errors/index.ts";
import type { InsightsService } from "../insights/service.ts";
import type { ArtistChoiceRepository, Clock } from "../ports/index.ts";

/** Years without a single listen (joint credits included) after which an artist is lost sight of. */
export const LOST_AFTER_YEARS = 2;
/** Fewest listens over all time for an artist to be worth asking about. */
export const LOST_MIN_LISTENS = 8;

const MAX_NAME = 512;

/** What a request says, and what is stored. */
const CHOICES: Record<string, ArtistChoice> = { keep: "kept", hide: "hidden" };

export interface LostArtists {
  years: number;
  minListens: number;
  /** Artists still waiting for an answer, `next` included. */
  remaining: number;
  /** The most played of them. */
  next: LostArtist | null;
  /** All of them, most played first. */
  artists: LostArtist[];
}

function artistName(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) throw ApiError.badRequest("artist is required.");
  if (value.length > MAX_NAME) throw ApiError.badRequest("artist is too long.");
  return value.trim();
}

export class LostArtistsService {
  constructor(
    private readonly insights: InsightsService,
    private readonly choices: ArtistChoiceRepository,
    private readonly clock: Clock,
  ) {}

  async waiting(user: User): Promise<LostArtists> {
    // The choices are read fresh, the list is cached: an artist just answered for never comes back.
    const [lost, decided] = await Promise.all([
      this.insights.lostArtists(user, LOST_AFTER_YEARS, LOST_MIN_LISTENS),
      this.choices.all(user.id),
    ]);
    const artists = lost.filter((a) => !decided.has(a.artistName));
    return {
      years: LOST_AFTER_YEARS,
      minListens: LOST_MIN_LISTENS,
      remaining: artists.length,
      next: artists[0] ?? null,
      artists,
    };
  }

  /** Records the answer for one artist. */
  async choose(user: User, artist: unknown, choice: unknown): Promise<void> {
    const name = artistName(artist);
    const stored =
      typeof choice === "string" && Object.hasOwn(CHOICES, choice) ? CHOICES[choice] : undefined;
    if (!stored) throw ApiError.badRequest("choice must be keep or hide.");
    await this.choices.set(user.id, name, stored, this.clock());
  }

  /** Forgets the answer: a hidden artist shows again, and the artist may be asked about again. */
  async reset(user: User, artist: unknown): Promise<void> {
    await this.choices.clear(user.id, artistName(artist));
  }
}
