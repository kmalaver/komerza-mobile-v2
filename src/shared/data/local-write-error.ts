/**
 * A local write the device refused for a reason the user can act on (e.g. the
 * cash closed meanwhile). `message` is user-facing, so forms show it as is.
 */
export class LocalWriteError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "LocalWriteError";
    this.code = code;
  }
}
