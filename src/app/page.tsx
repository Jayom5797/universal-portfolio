import Link from "next/link";
import { ArrowRight, Box, FileText, GitBranch, LineChart, Snowflake, BookOpen, Images } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { presets } from "@/lib/presets";
import { themeMap } from "@/lib/themes";

const blocksShowcase = [
  { icon: Box, name: "3D model viewer", text: "Upload a GLB or STL export. Visitors rotate, zoom and go full screen." },
  { icon: FileText, name: "PDF preview", text: "Drawings, reports, lesson plans and papers, readable in the page." },
  { icon: LineChart, name: "Charts & KPIs", text: "Type values or paste CSV. Bar, line or pie, themed to match." },
  { icon: GitBranch, name: "GitHub import", text: "Pull public repositories by username, then edit what shows." },
  { icon: BookOpen, name: "Publications", text: "Authors, venue, year and DOI links for academic work." },
  { icon: Images, name: "Galleries", text: "Render sets, site photos or drawings with captions." },
];

export default function Home() {
  const wrap = presets.find((p) => p.id === "winter-wrap")!;
  const core = presets.filter((p) => !p.seasonal && p.id !== "blank");
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main>
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-14 sm:pt-20">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground">
            <Snowflake size={13} className="text-primary" /> Winter placement season: get your work online before the January applications open
          </p>
          <h1 className="max-w-4xl text-4xl font-semibold tracking-tight sm:text-6xl">One professional identity, any discipline, no code.</h1>
          <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
            A developer shows repositories. A mechanical engineer shows a CAD model you can turn in your hand. A teacher shows lessons, a researcher shows papers.
            Universal Portfolio gives each of them the right blocks, a theme they like, and a link they can share.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/editor" className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Try the editor, no sign-up <ArrowRight size={16} /></Link>
            <Link href="/examples/mechanical" className="inline-flex items-center gap-2 rounded-lg border bg-card px-5 py-3 text-sm font-semibold">See a CAD portfolio</Link>
          </div>
        </section>

        <section className="border-y bg-card">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-[1.1fr_1fr] md:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">New for the season</p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight">{wrap.name}</h2>
              <p className="mt-3 text-muted-foreground">
                Close out the year with a page of what you made: highlights, your numbers month by month, milestones and plans for 2027.
                Share it with friends over the holidays, then switch it to a hiring portfolio when placement season starts. Same content, different template.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link href="/editor?preset=winter-wrap" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground">Make my 2026 wrap</Link>
                <Link href="/examples/winter-wrap" className="inline-flex items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold">See an example</Link>
              </div>
            </div>
            <ol className="space-y-3 text-sm">
              {["Pick a template for your profession, or the Winter Wrap.", "Edit sections, upload models and PDFs, reorder by drag or keyboard.", "Switch themes freely. Your content never changes.", "Sign in and publish to universal-portfolio/p/your-name."].map((s, i) => (
                <li key={i} className="flex gap-3 rounded-lg border bg-background p-3"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>{s}</li>
              ))}
            </ol>
          </div>
        </section>

        <section id="templates" className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-3xl font-semibold tracking-tight">Templates for real work</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">Each profession template is a starting set of sections. Every block works in every template, and every template works in every theme. The examples use fictional demo people.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...core, wrap, presets.find((p) => p.id === "blank")!].map((p) => (
              <article key={p.id} className="flex flex-col rounded-xl border bg-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{p.name}</h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{themeMap[p.theme.id].name} theme</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{p.audience}</p>
                <p className="mt-3 text-sm"><span className="font-medium">Signature:</span> {p.signature}</p>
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
            <h2 className="text-3xl font-semibold tracking-tight">Blocks that show the work itself</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {blocksShowcase.map(({ icon: Icon, name, text }) => (
                <div key={name} className="rounded-xl border bg-background p-5">
                  <Icon className="text-primary" size={20} />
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
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6 text-xs text-muted-foreground">
          <span>Universal Portfolio · built by DeadCode Labs · runs on AWS Amplify, Amazon S3 and Postgres</span>
          <span>MIT License</span>
        </div>
      </footer>
    </div>
  );
}
