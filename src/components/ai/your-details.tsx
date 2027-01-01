"use client";

import { useId, useState } from "react";
import { GitBranch } from "lucide-react";
import { PrismOrb } from "@/components/ui/prism-orb";
import { Button } from "@/components/ui/button";
import { hostOf, type DetailsInput, type ProfileLink } from "@/lib/profile-links";

/** What the profile already has, so the card starts filled in. */
export function detailsFrom(profile: { email: string; links: ProfileLink[] }): DetailsInput {
  const github = profile.links.find((l) => hostOf(l.url) === "github.com")?.url.replace(/^https?:\/\/(www\.)?github\.com\//i, "").split(/[/?#]/)[0] ?? "";
  const linkedin = profile.links.find((l) => hostOf(l.url) === "linkedin.com")?.url ?? "";
  return { email: profile.email, github, linkedin };
}

/**
 * The start screen's card for the few things people otherwise hunt for in the Profile tab: the email shown on the
 * page, a GitHub username (its public repositories are imported too) and a LinkedIn address. The panel does the saving.
 */
export function YourDetails({ initial, disabled, onSave }: {
  initial: DetailsInput;
  disabled: boolean;
  /** Saves the values. Resolves with a sentence about what happened, or throws an Error whose message is shown. */
  onSave: (d: DetailsInput) => Promise<string>;
}) {
  const [v, setV] = useState<DetailsInput>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const id = useId();
  const set = (k: keyof DetailsInput) => (e: React.ChangeEvent<HTMLInputElement>) => { setV((x) => ({ ...x, [k]: e.target.value })); setMsg(null); };
  const field = "h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || disabled) return;
    setBusy(true);
    setMsg(null);
    try { setMsg({ ok: true, text: await onSave(v) }); }
    catch (err) { setMsg({ ok: false, text: err instanceof Error ? err.message : "Could not save that." }); }
    finally { setBusy(false); }
  }

  return (
    <form className="rounded-xl border bg-card p-3" onSubmit={submit} aria-label="Your details">
      <p className="flex items-center gap-2 text-sm font-semibold"><GitBranch size={18} style={{ color: "var(--spectrum-3)" }} /> Your details and links</p>
      <p className="mt-0.5 text-xs text-muted-foreground">Optional. They go on your page. A GitHub username also imports your public repositories. LinkedIn cannot be imported, so paste its address.</p>
      <div className="mt-2 space-y-2">
        <div>
          <label htmlFor={`${id}-email`} className="text-xs font-medium">Email</label>
          <input id={`${id}-email`} type="email" autoComplete="email" maxLength={254} value={v.email} onChange={set("email")} placeholder="you@example.com" className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-github`} className="text-xs font-medium">GitHub username</label>
          <input id={`${id}-github`} autoComplete="off" maxLength={80} value={v.github} onChange={set("github")} placeholder="your-github-name" aria-label="GitHub username" className={field} />
        </div>
        <div>
          <label htmlFor={`${id}-linkedin`} className="text-xs font-medium">LinkedIn address</label>
          <input id={`${id}-linkedin`} autoComplete="off" maxLength={200} value={v.linkedin} onChange={set("linkedin")} placeholder="linkedin.com/in/your-name" className={field} />
        </div>
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <Button size="sm" type="submit" disabled={busy || disabled}>{busy ? <PrismOrb /> : null}Save</Button>
        {msg ? <p role={msg.ok ? "status" : "alert"} className={`min-w-0 flex-1 text-xs ${msg.ok ? "text-foreground" : "text-destructive"}`}>{msg.text}</p> : null}
      </div>
    </form>
  );
}
