import { createClient } from "@aws-amplifygen3/backend-client-js";

type Client = ReturnType<typeof createClient>;
let client: Client | undefined;

/**
 * Browser client for the Amplify Gen 3 backend. The session is kept in a cookie on the app's own host
 * (sessionStore: "cookie") so server route handlers can identify the signed-in user.
 * Call only from browser code (effects and event handlers).
 */
export function backend(): Client {
  if (!client) {
    client = createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, {
      auth: { sessionStore: "cookie" },
    });
  }
  return client;
}

export const backendConfigured = Boolean(process.env.AMPLIFY_BACKEND_URL && process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY);

/** Maps backend error codes to sentences a user can act on. */
export function friendlyError(error: { code?: string; message?: string } | null | undefined): string {
  if (!error) return "";
  switch (error.code) {
    case "INVALID_EMAIL_OR_PASSWORD": return "That email and password don't match.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
    case "USER_ALREADY_EXISTS": return "An account with that email already exists. Sign in instead.";
    case "PASSWORD_TOO_SHORT": return "Use a password of at least 8 characters.";
    case "INVALID_EMAIL": return "That email address doesn't look right.";
    case "23505": return "That address is already taken. Choose another.";
    case "42501": return "You don't have permission to do that. Sign in again.";
    case "over_request_rate_limit": return "Too many attempts. Wait a minute and try again.";
    case "EMAIL_NOT_VERIFIED": return "Verify your email first. We sent you a link.";
    case "INVALID_TOKEN":
    case "TOKEN_EXPIRED": return "This link has expired or was already used. Ask for a new one.";
    case "PASSWORD_TOO_LONG": return "That password is too long.";
    case "INVALID_CALLBACK_URL": return "Something is misconfigured on our side. Please try again later.";
    default: return "Something went wrong. Please try again.";
  }
}
