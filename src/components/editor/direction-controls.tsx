"use client";
import { useState } from "react";
import { Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api-client";
import type { PortfolioDoc } from "@/lib/schema";
import { detectProfession, DIRECTIONS, getDirection, getMotion, getProfession, MOTIONS, PROFESSIONS } from "@/lib/skills/config";
import { interpretWishes, parseChoice, planDesign, recommendedDirections, type DesignChoice, type DesignPlan } from "@/lib/skills/director";
const SELECT = "h-8 w-full rounded-md border border-input bg-background px-2 text-xs";
interface Report { plan: DesignPlan; aiCalls: number; text: string }
/**
 * The page-wide design controls: direction, motion and profession, and a box for wishes about the whole page. Choosing
 * from a list plans the page in code and uses no AI. Only a wish that code cannot read is sent to the model, once, and
 * the model's reply is only a choice from these same lists. Every change is one undo step (`onApply`), and layouts the
 * person chose are kept.
 */
export function DirectionControls({ doc, onApply }: { doc: PortfolioDoc; onApply: (next: PortfolioDoc, label: string) => void }) {
  const [wishes, setWishes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const detected = detectProfession(doc);
  const direction = getDirection(doc.theme.direction);
  const recommended = recommendedDirections(detected?.id);
  function run(choice: DesignChoice, label: string, extra: { layouts?: ReturnType<typeof interpretWishes>["layouts"]; saveProfession?: boolean; aiCalls?: number } = {}) {
    const plan = planDesign(doc, { choice, layouts: extra.layouts, saveProfession: extra.saveProfession });
    setError("");
    setReport({ plan, aiCalls: extra.aiCalls ?? 0, text: label });
    if (plan.changed) onApply(plan.doc, label);
  }
  async function designWholePage() {
    setError("");
    const read = interpretWishes(doc, wishes);
    if (!read.needsAi) {
      // Plain, or understood by code: no AI call.
      run(read.choice, wishes.trim() ? "Design the whole page" : "Regenerate design", { layouts: read.layouts, saveProfession: !!read.choice.profession });
      return;
    }
    setBusy(true);
    try {
      const r = await api<{ choice: unknown; source: string }>("/api/ai/design-plan", { method: "POST", body: { doc, wishes } });
      const choice = parseChoice(r.choice);
      if (!Object.keys(choice).length) setError("Prism AI could not turn that into a design. The page was planned from its own content instead.");
      run(choice, "Design the whole page", { saveProfession: !!choice.profession, aiCalls: 1 });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Prism AI could not answer right now.");
      run({}, "Design the whole page");
    } finally {
      setBusy(false);
    }
  }
  const noteCount = report ? report.plan.notes.length + report.plan.suggestions.length + report.plan.findings.length : 0;
  return (
    <div data-testid="direction-controls" className="space-y-3 rounded-lg border p-3">
      <div>
        <p className="text-xs font-semibold">Design direction</p>
        <p className="text-[11px] text-muted-foreground">A direction plans the whole page: type, spacing, rhythm, layouts and motion. It changes no words. Layouts you chose are kept. No AI is used.</p>
      </div>
      <label className="block">
        <span className="mb-1 block text-xs font-medium">Direction</span>
        <select className={SELECT} data-testid="direction-select" value={direction?.id ?? ""} aria-label="Design direction"
          onChange={(e) => {
            const id = e.target.value;
            if (!id) onApply({ ...doc, theme: { ...doc.theme, direction: undefined } }, "Design direction: none");
            else run({ direction: id }, `Design direction: ${getDirection(id)?.name ?? id}`);
          }}>
          <option value="">None (theme only)</option>
          {DIRECTIONS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        {direction ? <span className="mt-1 block text-[11px] text-muted-foreground">{direction.description}</span> : null}
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium">Motion</span>
        <select className={SELECT} data-testid="motion-select" value={doc.theme.motion && getMotion(doc.theme.motion) ? doc.theme.motion : ""} aria-label="Motion"
          onChange={(e) => {
            const id = e.target.value;
            const { motion: _m, ...rest } = doc.theme;
            void _m;
            onApply({ ...doc, theme: id ? { ...rest, motion: id } : rest }, `Motion: ${id ? getMotion(id)?.name : "direction's own"}`);
          }}>
          <option value="">{direction ? `${getMotion(direction.config.motion)?.name ?? "None"} (from the direction)` : "None"}</option>
          {MOTIONS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <span className="mt-1 block text-[11px] text-muted-foreground">Motion never runs for visitors who ask their device for reduced motion.</span>
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium">Profession</span>
        <select className={SELECT} data-testid="profession-select" value={doc.profession && getProfession(doc.profession) ? doc.profession : ""} aria-label="Profession"
          onChange={(e) => {
            const id = e.target.value;
            const { profession: _p, ...rest } = doc;
            void _p;
            onApply(id ? { ...doc, profession: id } : (rest as PortfolioDoc), `Profession: ${id ? getProfession(id)?.name : "not set"}`);
          }}>
          <option value="">{detected ? `Detected: ${getProfession(detected.id)?.name}` : "Not set"}</option>
          {PROFESSIONS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      {detected && recommended.length ? (
        <div data-testid="profession-recommendations">
          <p className="mb-1 text-[11px] text-muted-foreground">Suits a {getProfession(detected.id)?.name.toLowerCase()}:</p>
          <div className="flex flex-wrap gap-1.5">
            {recommended.map((id) => (
              <button key={id} type="button" data-direction-chip={id} className="rounded-full border px-2.5 py-1 text-[11px] hover:bg-muted" onClick={() => run({ direction: id }, `Design direction: ${getDirection(id)?.name ?? id}`)}>
                {getDirection(id)?.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      <div>
        <label htmlFor="design-wishes" className="mb-1 block text-xs font-medium">Design the whole page</label>
        <Textarea id="design-wishes" data-testid="design-wishes" rows={2} maxLength={500} value={wishes} onChange={(e) => setWishes(e.target.value)} placeholder="Optional: for example “editorial, with no animations” or “projects as a card grid”" className="text-xs" />
        <Button type="button" size="sm" variant="secondary" className="mt-1.5 w-full" disabled={busy} onClick={designWholePage} data-testid="design-whole-page">
          <Wand2 className="size-3.5" aria-hidden="true" /> {busy ? "Designing…" : wishes.trim() ? "Design the whole page" : "Regenerate design"}
        </Button>
        <p className="mt-1 text-[11px] text-muted-foreground">Words that name a direction, a motion, a profession or a layout are read without AI. Other wishes use one AI request.</p>
      </div>
      {error ? <p role="alert" className="text-[11px] text-destructive">{error}</p> : null}
      {report ? (
        <div data-testid="design-report" aria-live="polite" className="rounded-md bg-muted p-2 text-[11px]">
          <p className="font-medium">{report.plan.changed ? "Design applied." : "Nothing to change."} {report.aiCalls ? "1 AI request." : "No AI used."}</p>
          {noteCount ? (
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
              {report.plan.notes.map((n) => <li key={n}>{n}</li>)}
              {report.plan.suggestions.map((n) => <li key={n}>{n}</li>)}
              {report.plan.findings.map((f, i) => <li key={`${f.check}-${i}`}>{f.message}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
