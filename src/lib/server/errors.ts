/** An expected failure with a message that is safe to show the user. Anything else becomes a generic 500. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string, readonly headers?: Record<string, string>) {
    super(message);
  }
}

export const notFound = () => new HttpError(404, "That portfolio was not found, or it belongs to another account.");
