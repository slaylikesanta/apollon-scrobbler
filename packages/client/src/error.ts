/** The API's error body: `{ "code": <status>, "error": "<message>" }`. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  static async from(response: Response): Promise<ApiError> {
    let message = response.statusText || `HTTP ${response.status}`;
    try {
      const body = (await response.json()) as { error?: unknown; message?: unknown };
      if (typeof body.error === "string") message = body.error;
      else if (typeof body.message === "string") message = body.message;
    } catch {
      // Not JSON: keep the status text.
    }
    return new ApiError(response.status, message);
  }
}

/**
 * An API error, also when it was made by another copy of this module (a bundler may load the package twice,
 * once per environment): recognised by its name and status, not only by its class.
 */
export const isApiError = (e: unknown): e is ApiError =>
  e instanceof ApiError ||
  (e instanceof Error &&
    e.name === "ApiError" &&
    typeof (e as { status?: unknown }).status === "number");

export const isNotFound = (e: unknown) => isApiError(e) && e.status === 404;
export const isUnauthorized = (e: unknown) => isApiError(e) && e.status === 401;
