import "server-only";
import { appendFile } from "node:fs/promises";
import path from "node:path";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { HttpError } from "@/lib/server/errors";

/**
 * Sends the few emails the app needs (today: password reset). In production it uses Amazon SES and needs
 *   MAIL_FROM  a sender address or domain verified in SES, for example "Prism <no-reply@example.com>"
 *   APP_URL    the public address of the site, for example https://prism.example.com, used for links in the email
 * In development, with MAIL_FROM unset, nothing is sent: the message is printed to the server console and appended to
 * a git-ignored outbox file, so the whole flow can be tried and tested without an email service.
 */
export interface Mail { to: string; subject: string; text: string; html: string }

const isProduction = () => process.env.NODE_ENV === "production";

/** The address of the site for links in emails. In production only the configured address is used, never the request's Host header. */
export function appUrl(request: Request): string | null {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (configured) return /^https?:\/\//i.test(configured) ? configured : null;
  return isProduction() ? null : new URL(request.url).origin;
}

/** Whether this server can send mail right now. Production needs both MAIL_FROM and APP_URL. */
export function mailReady(): boolean {
  if (!isProduction()) return true;
  return !!process.env.MAIL_FROM?.trim() && /^https?:\/\//i.test(process.env.APP_URL?.trim() ?? "");
}

export const MAIL_NOT_READY = "Password reset by email is not set up on this server yet.";

let ses: SESv2Client | undefined;

export async function sendMail(m: Mail): Promise<void> {
  const from = process.env.MAIL_FROM?.trim();
  if (from) {
    ses ??= new SESv2Client({ region: process.env.MAIL_REGION || process.env.AWS_REGION || "us-east-1" });
    await ses.send(new SendEmailCommand({
      FromEmailAddress: from,
      Destination: { ToAddresses: [m.to] },
      Content: { Simple: { Subject: { Data: m.subject, Charset: "UTF-8" }, Body: { Text: { Data: m.text, Charset: "UTF-8" }, Html: { Data: m.html, Charset: "UTF-8" } } } },
    }));
    return;
  }
  if (isProduction()) throw new HttpError(503, MAIL_NOT_READY);
  console.log(`[dev mail] to ${m.to}: ${m.subject}\n${m.text}`);
  const file = process.env.DEV_MAIL_OUTBOX || path.join(process.cwd(), ".dev-mail-outbox.jsonl");
  await appendFile(file, JSON.stringify({ at: new Date().toISOString(), ...m }) + "\n", "utf8").catch(() => {});
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** The password reset email: the link is the only thing in it that matters, and it works once for an hour. */
export function resetMail(to: string, name: string, link: string): Mail {
  const hello = name.trim() ? `Hi ${name.trim()},` : "Hi,";
  const text = `${hello}\n\nSomeone asked to reset the password for your Prism account. To choose a new password, open this link within one hour:\n\n${link}\n\nIf you did not ask for this, you can ignore this email. Your password stays the same.\n`;
  const html = `<p>${esc(hello)}</p><p>Someone asked to reset the password for your Prism account. To choose a new password, use the button within one hour.</p>`
    + `<p><a href="${esc(link)}" style="display:inline-block;padding:10px 18px;background:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:600">Choose a new password</a></p>`
    + `<p style="color:#555">Or paste this address into your browser:<br>${esc(link)}</p><p style="color:#555">If you did not ask for this, ignore this email. Your password stays the same.</p>`;
  return { to, subject: "Reset your Prism password", text, html };
}
