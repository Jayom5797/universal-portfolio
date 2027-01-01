import { assertSameOrigin, handle, HttpError, json, readBody } from "@/lib/server/api";
import { clear, clientIp, emailBucket, hit, SIGNIN_WINDOW } from "@/lib/server/auth/rate-limit";
import { endAllSessions, setPassword, takeResetToken } from "@/lib/server/auth/reset";
import { passwordProblem } from "@/lib/server/auth/validate";

const WINDOW = 60 * 60;
const PER_IP = 30;

/** Sets a new password with a reset link's token, then signs the account out everywhere. The token works once. */
export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    const raw = (await readBody(request, 4096)) as Record<string, unknown> | null;
    const token = typeof raw?.token === "string" ? raw.token : "";
    const password = raw?.password;
    const rate = await hit(`reset-ip#${clientIp(request.headers)}`, PER_IP, WINDOW);
    if (!rate.ok) throw new HttpError(429, "Too many attempts. Wait a while and try again.", { "retry-after": String(rate.retryAfter) });
    // The password is checked before the token is used up, so a too-short password does not burn the link.
    const problem = passwordProblem(password);
    if (problem) throw new HttpError(400, problem);
    const who = await takeResetToken(token);
    if (!who) throw new HttpError(400, "This link has expired or was already used. Ask for a new one.");
    if (!(await setPassword(who.email, password as string))) throw new HttpError(400, "This link has expired or was already used. Ask for a new one.");
    await endAllSessions(who.userId);
    // Sign-in attempts counted against this account before the reset no longer lock the person out.
    await clear(emailBucket(who.email), SIGNIN_WINDOW);
    return json({ ok: true });
  });
}
