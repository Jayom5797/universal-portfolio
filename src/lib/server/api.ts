import "server-only";
import { getServerUser } from "@/lib/server/backend";
import { isSameOrigin } from "@/lib/server/auth/origin";
import { HttpError, notFound } from "@/lib/server/errors";

export { HttpError };

export function json(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store", ...headers } });
}

/** Reads a JSON body of at most maxBytes characters. */
export async function readBody(request: Request, maxBytes: number): Promise<unknown> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) throw new HttpError(413, "That request is too large.");
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, "That request is too large.");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "That request could not be read.");
  }
}

/** Call first in every handler that changes data. */
export function assertSameOrigin(request: Request): void {
  if (!isSameOrigin(request.headers)) throw new HttpError(403, "This request did not come from Prism.");
}

export async function requireUser(): Promise<{ id: string; email: string }> {
  const user = await getServerUser();
  if (!user) throw new HttpError(401, "Sign in to continue.");
  return { id: user.id, email: user.email ?? "" };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function requireId(id: string): string {
  if (!UUID.test(id)) throw notFound();
  return id.toLowerCase();
}

/** Runs a handler and turns thrown errors into JSON responses. Details of unexpected errors stay in the server log. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status, e.headers);
    const name = (e as { name?: string } | null)?.name;
    if (name === "CredentialsProviderError") {
      console.error("API error: no AWS credentials. Set AWS_PROFILE (for example in .env.local) or run with an IAM role.", e);
      return json({ error: "The service is unavailable right now. Please try again shortly." }, 503);
    }
    if (name === "ResourceNotFoundException") {
      console.error("API error: a DynamoDB table is missing. Run `npm run dynamodb:setup`.", e);
      return json({ error: "The service is unavailable right now. Please try again shortly." }, 503);
    }
    console.error("API error", e);
    return json({ error: "Something went wrong on our side. Please try again." }, 500);
  }
}
