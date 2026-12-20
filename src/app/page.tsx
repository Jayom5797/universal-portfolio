import Link from "next/link";
import { ArrowRight, BookOpen, Box, FileText, GitBranch, Images, LineChart, Snowflake } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { PrismMark } from "@/components/brand/prism-mark";
import { Refraction } from "@/components/brand/refraction";
import { presets } from "@/lib/presets";
import { themeMap } from "@/lib/themes";

const facets = [
  { icon: Box, name: "3D models", text: "Upload a GLB or STL export. Visitors rotate, zoom, explode assemblies and go full screen." },
  { icon: FileText, name: "Drawings and documents", text: "Multi-page PDF drawings, reports, lesson plans and papers, readable in the page." },
  { icon: LineChart, name: "Charts and KPIs", text: "Type values or paste CSV. Bar, line or pie, themed to match." },
  { icon: GitBranch, name: "GitHub projects", text: "Pull public repositories by username, then edit what shows." },
  { icon: BookOpen, name: "Publications", text: "Authors, venue, year and DOI links for academic work." },
  { icon: Images, name: "Galleries", text: "Render sets, site photos or drawings with captions." },
];

const steps = [
  "Pick a Prism Template for your profession, or the Winter Wrap.",
  "Add facets in Prism Builder: models, drawings, papers, projects. Reorder by drag or keyboard.",
  "Switch themes freely. Your content never changes.",
  "Publish your Prism to a Prism Profile at /p/your-name.",
];

export default function Home() {
  const wrap = presets.find((p) => p.id === "winter-wrap")!;
  const core = presets.filter((p) => !p.seasonal && p.id !== "blank");
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main>
        <section className="prism-stage">
          <Refraction className="pointer-events-none absolute right-[-6%] top-1/2 hidden w-[40%] max-w-[620px] -translate-y-1/2 lg:block" />
          <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:pb-28 sm:pt-24">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/75">
              <Snowflake size={13} /> Winter placement season: get your work online before January applications open
            </p>
            <h1 className="max-w-4xl text-4xl font-semibold tracking-tight sm:text-6xl">
              Your work has a <span className="text-spectrum">spectrum</span>.<br className="hidden sm:block" /> Let it show.
            </h1>
            <p className="mt-5 text-lg font-medium text-white/90">One identity. Your complete professional spectrum.</p>
            <p className="mt-4 max-w-2xl text-base text-white/65">
              Prism is a universal no-code portfolio platform. People from any profession bring their work, credentials and accomplishments together
              into one interactive professional identity: a developer&apos;s repositories, an engineer&apos;s CAD assembly you can pull apart, a teacher&apos;s lessons, a researcher&apos;s papers.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/editor" className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-[var(--ink)] hover:bg-white/90">
                Build your Prism <ArrowRight size={16} />
              </Link>
              <Link href="/examples/mechanical" className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-sm font-semibold text-white hover:bg-white/5">
                See a CAD engineer&apos;s Prism Profile
              </Link>
            </div>
            <p className="mt-4 text-xs text-white/45">No sign-up needed to try Prism Builder.</p>
          </div>
          <div className="spectrum-rule" />
        </section>

        <section className="border-b bg-card">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-[1.1fr_1fr] md:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">New for the season</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">{wrap.name}</h2>
              <p className="mt-3 text-muted-foreground">
                Close out the year with a Prism of what you made: highlights, your numbers month by month, milestones and plans for 2027.
                Share it over the holidays, then add profession facets when placement season starts. Same content, different template.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/editor?preset=winter-wrap" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Build my 2026 Prism</Link>
                <Link href="/examples/winter-wrap" className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold">See an example</Link>
              </div>
            </div>
            <ol className="space-y-3 text-sm">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3 rounded-lg border bg-background p-3">
                  <span className="bg-spectrum grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white">{i + 1}</span>{s}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="templates" className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-3xl font-semibold tracking-tight">Prism Templates for real work</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">Each template is a starting set of facets for a profession. Every facet works in every template, and every template works in every theme. The examples use fictional demo people.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...core, wrap, presets.find((p) => p.id === "blank")!].map((p) => (
              <article key={p.id} className={`flex flex-col rounded-xl p-5 ${p.seasonal ? "spectrum-border" : "border bg-card"}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{p.name}</h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{themeMap[p.theme.id].name} theme</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{p.audience}</p>
                <p className="mt-3 text-sm"><span className="font-medium">Signature facet:</span> {p.signature}</p>
                <div className="mt-auto flex gap-2 pt-5">
                  <Link href={`/editor?preset=${p.id}`} className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">Use template</Link>
                  {p.id !== "blank" ? <Link href={`/examples/${p.id}`} className="rounded-md border px-3 py-1.5 text-sm font-medium">View example</Link> : null}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="border-t bg-card">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 className="text-3xl font-semibold tracking-tight">Facets that show the work itself</h2>
            <p className="mt-2 max-w-2xl text-muted-foreground">A facet is one part of your Prism. Add the ones your work needs, in any order.</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {facets.map(({ icon: Icon, name, text }) => (
                <div key={name} className="rounded-xl border bg-background p-5">
                  <Icon size={20} style={{ color: "var(--spectrum-2)" }} />
                  <h3 className="mt-3 font-semibold">{name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </div>
              ))}
            </div>
            <p className="mt-8 text-xs text-muted-foreground">Credentials show as self-reported unless you add a source link, and a link is shown as a source, never as verification.</p>
          </div>
        </section>
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-2"><PrismMark size={18} /> Prism · built by DeadCode Labs · runs on AWS Amplify, Amazon S3 and Postgres</span>
          <span>MIT License</span>
        </div>
      </footer>
    </div>
  );
}
