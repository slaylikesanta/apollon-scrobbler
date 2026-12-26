import type { User } from "@scrobbler/types";
import { ApiError } from "../errors/index.ts";
import type { Clock, UserRepository } from "../ports/index.ts";

export const USER_NAME_RE = /^[A-Za-z0-9_.-]{1,64}$/;

export function isValidUserName(name: unknown): name is string {
  return typeof name === "string" && USER_NAME_RE.test(name);
}

export function assertValidUserName(name: unknown): asserts name is string {
  if (!isValidUserName(name)) {
    throw ApiError.badRequest(
      "user_name must be 1 to 64 characters: letters, digits, '_', '.' or '-'.",
    );
  }
}

export class UserService {
  constructor(
    private readonly users: UserRepository,
    private readonly clock: Clock,
  ) {}

  async requireByName(name: string): Promise<User> {
    const user = await this.users.findByName(name);
    if (!user) throw ApiError.notFound(`Cannot find user: ${name}`);
    return user;
  }

  /**
   * The user, if `viewer` may read their listens and stats. A private profile looks exactly like an
   * unknown user to everyone else, so its existence is not revealed.
   */
  async requireReadable(name: string, viewer: User | null): Promise<User> {
    const user = await this.requireByName(name);
    if (user.isPrivate && viewer?.id !== user.id)
      throw ApiError.notFound(`Cannot find user: ${name}`);
    return user;
  }

  /** What only the user reads, whatever their profile's visibility: the same 404 as a private profile for anyone else. */
  async requireOwn(name: string, viewer: User | null): Promise<User> {
    const user = await this.requireByName(name);
    if (viewer?.id !== user.id) throw ApiError.notFound(`Cannot find user: ${name}`);
    return user;
  }

  async setPrivate(user: User, isPrivate: unknown): Promise<User> {
    if (typeof isPrivate !== "boolean") throw ApiError.badRequest("private must be true or false.");
    const updated = await this.users.setPrivate(user.id, isPrivate);
    if (!updated) throw ApiError.notFound(`Cannot find user: ${user.name}`);
    return updated;
  }

  /** Sets the profile's accent colour (`#rrggbb`), or resets it with null. */
  async setAccent(user: User, accent: unknown): Promise<User> {
    if (accent !== null && (typeof accent !== "string" || !/^#[0-9a-f]{6}$/i.test(accent))) {
      throw ApiError.badRequest("accent must be a colour like #7c3aed, or null.");
    }
    const updated = await this.users.setAccent(
      user.id,
      accent === null ? null : accent.toLowerCase(),
    );
    if (!updated) throw ApiError.notFound(`Cannot find user: ${user.name}`);
    return updated;
  }

  async requireByAuthId(authUserId: string): Promise<User> {
    const user = await this.users.findByAuthId(authUserId);
    if (!user) throw ApiError.notFound("This account has no scrobbler profile.");
    return user;
  }

  /** Creates the scrobbler profile of a new identity-provider account. */
  async createProfile(authUserId: string, name: unknown): Promise<User> {
    assertValidUserName(name);
    const user = await this.users.create(authUserId, name, this.clock());
    if (!user) throw new ApiError(409, `User ${name} already exists.`);
    return user;
  }
}
