import { assertSameOrigin, handle, HttpError, json, readBody } from "@/lib/server/api";
import { clear, clientIp, emailBucket, hit, ipBucket, SIGNIN_PER_EMAIL, SIGNIN_PER_IP, SIGNIN_WINDOW } from "@/lib/server/auth/rate-limit";
import { createSession } from "@/lib/server/auth/session";
import { getUserByEmail } from "@/lib/server/auth/users";
import { verifyPassword } from "@/lib/server/auth/password";
import { normalizeEmail, PASSWORD_MAX } from "@/lib/server/auth/validate";

// One message for an unknown email and a wrong password, so the form cannot be used to find out who has an account.
const NO_MATCH = "That email and password don't match.";

export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    const raw = await readBody(request, 4096);
    const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const email = normalizeEmail(b.email);
    if (!email) throw new HttpError(400, "That email address doesn't look right.");
    const password = typeof b.password === "string" ? b.password : "";
    if (!password || password.length > PASSWORD_MAX) throw new HttpError(401, NO_MATCH);

    // Count the attempt first. Checking the password first would let parallel guesses all run before any is counted.
    const [perEmail, perIp] = await Promise.all([
      hit(emailBucket(email), SIGNIN_PER_EMAIL, SIGNIN_WINDOW),
      hit(ipBucket("in", clientIp(request.headers)), SIGNIN_PER_IP, SIGNIN_WINDOW),
    ]);
    if (!perEmail.ok || !perIp.ok) {
      const wait = Math.max(perEmail.ok ? 0 : perEmail.retryAfter, perIp.ok ? 0 : perIp.retryAfter);
      throw new HttpError(429, "Too many attempts. Wait a few minutes and try again.", { "retry-after": String(wait) });
    }

    const user = await getUserByEmail(email);
    const ok = await verifyPassword(password, user?.passwordHash);
    if (!user || !ok) throw new HttpError(401, NO_MATCH);

    await clear(emailBucket(email), SIGNIN_WINDOW);
    await createSession({ id: user.id, email: user.email, name: user.name });
    return json({ user: { id: user.id, email: user.email, name: user.name } });
  });
}
