import { assertSameOrigin, handle, HttpError, json, readBody } from "@/lib/server/api";
import { clientIp, hit, ipBucket, SIGNUP_PER_IP, SIGNUP_WINDOW } from "@/lib/server/auth/rate-limit";
import { createSession } from "@/lib/server/auth/session";
import { createUser } from "@/lib/server/auth/users";
import { displayName, normalizeEmail, passwordProblem } from "@/lib/server/auth/validate";

/** Creates an account and signs it in. There is no email step: the account works immediately. */
export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    const limit = await hit(ipBucket("up", clientIp(request.headers)), SIGNUP_PER_IP, SIGNUP_WINDOW);
    if (!limit.ok) throw new HttpError(429, "Too many attempts. Wait a while and try again.", { "retry-after": String(limit.retryAfter) });
    const raw = await readBody(request, 4096);
    const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const email = normalizeEmail(b.email);
    if (!email) throw new HttpError(400, "That email address doesn't look right.");
    const problem = passwordProblem(b.password);
    if (problem) throw new HttpError(400, problem);
    const user = await createUser(email, displayName(b.name, email), String(b.password));
    if (!user) throw new HttpError(409, "An account with that email already exists. Sign in instead.");
    await createSession({ id: user.id, email: user.email, name: user.name });
    return json({ user: { id: user.id, email: user.email, name: user.name } }, 201);
  });
}
