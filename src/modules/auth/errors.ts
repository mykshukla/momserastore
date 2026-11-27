export type AppErrorCode = "unauthenticated" | "forbidden" | "not_found" | "invalid" | "conflict";

/** A rule was broken. The message is safe to show to the admin user. */
export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}
