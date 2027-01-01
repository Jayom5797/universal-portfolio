import { assertSameOrigin, handle, HttpError, json, readBody } from "@/lib/server/api";
import { clientIp, hit } from "@/lib/server/auth/rate-limit";
import { createResetToken } from "@/lib/server/auth/reset";
import { getUserByEmail } from "@/lib/server/auth/users";
import { normalizeEmail } from "@/lib/server/auth/validate";
import { sha256Hex } from "@/lib/server/auth/token";
import { appUrl, MAIL_NOT_READY, mailReady, resetMail, sendMail } from "@/lib/server/mail";

const WINDOW = 60 * 60;
const PER_EMAIL = 3;
const PER_IP = 20;

/** The same sentence whether or not the address has an account, so this form cannot be used to find out who does. */
const FORGOT_ANSWER = "If an account exists for that address, an email with a link to choose a new password is on its way. The link works for one hour.";

export async function POST(request: Request) {
  return handle(async () => {
    assertSameOrigin(request);
    const raw = await readBody(request, 2048);
    const email = normalizeEmail((raw && typeof raw === "object" ? (raw as Record<string, unknown>).email : undefined));
    if (!email) throw new HttpError(400, "That email address doesn't look right.");
    // Say plainly when this server cannot send mail. Pretending would leave people waiting for an email that never comes.
    const base = appUrl(request);
    if (!mailReady() || !base) throw new HttpError(503, MAIL_NOT_READY);

    const [perEmail, perIp] = await Promise.all([hit(`forgot-email#${sha256Hex(email)}`, PER_EMAIL, WINDOW), hit(`forgot-ip#${clientIp(request.headers)}`, PER_IP, WINDOW)]);
    if (!perEmail.ok || !perIp.ok) {
      const wait = Math.max(perEmail.ok ? 0 : perEmail.retryAfter, perIp.ok ? 0 : perIp.retryAfter);
      throw new HttpError(429, "Too many reset requests. Wait a while and try again.", { "retry-after": String(wait) });
    }

    const user = await getUserByEmail(email);
    if (user) {
      try {
        const token = await createResetToken(user);
        // The token travels in the part of the address after #, which browsers never send to any server.
        await sendMail(resetMail(user.email, user.name, `${base}/reset-password#token=${token}`));
      } catch (e) {
        // Not reported to the caller: a different answer for real accounts would reveal which emails have one.
        console.error("Password reset email failed", (e as { name?: string; message?: string } | null)?.name, String((e as { message?: string } | null)?.message ?? "").slice(0, 200));
      }
    }
    return json({ ok: true, message: FORGOT_ANSWER });
  });
}
